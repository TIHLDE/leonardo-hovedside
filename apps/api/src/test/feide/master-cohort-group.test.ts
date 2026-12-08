import {
    applyFeideStudyPrograms,
    parseValidStudyPrograms,
    partitionByCampus,
    resolveCampus,
} from "@leonardo/auth/feide";
import { type DbRelations, schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

const kull = (code: string, year: string) => ({
    id: `fc:fs:fs:kull:ntnu.no:${code}:${year}`,
    type: "fc:fs:kull",
    displayName: `Kull for Høst ${year.slice(0, 4)} ${code}`,
    membership: { active: true },
});

const prg = (code: string) => ({
    id: `fc:fs:fs:prg:ntnu.no:${code}`,
    type: "fc:fs:prg",
    displayName: code,
    membership: { active: true },
});

const emne = (code: string) => ({
    id: `fc:fs:fs:emne:ntnu.no:${code}:1`,
    type: "fc:fs:emne",
    displayName: code,
    membership: { active: true },
});

const trondheimCourses = ["INGT1002", "IMAT1002", "IDATT1003"];

const DURING_INTAKE = new Date("2026-08-15T12:00:00Z");

type FeideGroups = Parameters<typeof parseValidStudyPrograms>[0];

const seedProgrammes = async (db: NodePgDatabase<DbRelations>) => {
    await db
        .insert(schema.group)
        .values([
            {
                slug: "dataingenior",
                name: "Dataingeniør",
                type: "STUDY",
                finesInfo: "",
                finesActivated: false,
            },
            {
                slug: "digital-samhandling",
                name: "Digital transformasjon",
                type: "STUDY",
                finesInfo: "",
                finesActivated: false,
            },
        ])
        .onConflictDoNothing();

    await db
        .insert(schema.studyProgram)
        .values([
            {
                slug: "dataingenior",
                feideCode: "BIDATA",
                displayName: "Dataingeniør",
                type: "bachelor",
            },
            {
                slug: "digital-samhandling",
                feideCode: "ITMAIKTSA",
                displayName: "Digital Samhandling",
                type: "master",
            },
        ])
        .onConflictDoNothing();

    await db
        .insert(schema.role)
        .values([{ name: "member" }, { name: "alumni" }])
        .onConflictDoNothing();
};

const signInWithFeide = async (
    db: NodePgDatabase<DbRelations>,
    userId: string,
    groups: FeideGroups,
    now = DURING_INTAKE,
) => {
    const campus = resolveCampus(groups);
    const { allowed, campusRejected } = partitionByCampus(
        parseValidStudyPrograms(groups),
        campus,
    );

    await applyFeideStudyPrograms(
        db,
        userId,
        allowed,
        campusRejected,
        campus,
        now,
    );
};

const cohortGroupsOf = async (
    db: NodePgDatabase<DbRelations>,
    userId: string,
) => {
    const rows = await db
        .select({ slug: schema.groupMembership.groupSlug })
        .from(schema.groupMembership)
        .where(eq(schema.groupMembership.userId, userId));

    return rows
        .map((r) => r.slug)
        .filter((slug) => /^\d{4}$/.test(slug))
        .sort();
};

const studyGroupsOf = async (
    db: NodePgDatabase<DbRelations>,
    userId: string,
) => {
    const rows = await db
        .select({ slug: schema.groupMembership.groupSlug })
        .from(schema.groupMembership)
        .innerJoin(
            schema.group,
            eq(schema.group.slug, schema.groupMembership.groupSlug),
        )
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                eq(schema.group.type, "STUDY"),
            ),
        );

    return rows.map((r) => r.slug).sort();
};

const membershipFor = async (
    db: NodePgDatabase<DbRelations>,
    userId: string,
    feideCode: string,
) => {
    const [row] = await db
        .select({
            startYear: schema.studyProgramMembership.startYear,
            source: schema.studyProgramMembership.startYearSource,
        })
        .from(schema.studyProgramMembership)
        .innerJoin(
            schema.studyProgram,
            eq(
                schema.studyProgram.id,
                schema.studyProgramMembership.studyProgramId,
            ),
        )
        .where(
            and(
                eq(schema.studyProgramMembership.userId, userId),
                eq(schema.studyProgram.feideCode, feideCode),
            ),
        )
        .limit(1);

    return row;
};

describe("a master's intake", () => {
    integrationTest(
        "is recorded on the programme row, never as a cohort group",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("ITMAIKTSA"),
                kull("ITMAIKTSA", "2026H"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await membershipFor(ctx.db, user.id, "ITMAIKTSA")).toEqual({
                startYear: 2026,
                source: "feide",
            });

            expect(await studyGroupsOf(ctx.db, user.id)).toEqual([
                "digital-samhandling",
            ]);
            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual([]);
        },
    );

    integrationTest(
        "leaves the bachelor cohort standing when a member continues onto a master",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(
                ctx.db,
                user.id,
                [
                    prg("BIDATA"),
                    kull("BIDATA", "2023H"),
                    ...trondheimCourses.map(emne),
                ],
                new Date("2025-09-01T12:00:00Z"),
            );

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2023"]);

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                kull("BIDATA", "2023H"),
                prg("ITMAIKTSA"),
                kull("ITMAIKTSA", "2026H"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2023"]);
            expect(await studyGroupsOf(ctx.db, user.id)).toEqual([
                "dataingenior",
                "digital-samhandling",
            ]);
        },
    );
});
