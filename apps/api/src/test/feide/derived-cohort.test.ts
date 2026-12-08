import {
    applyFeideStudyPrograms,
    currentAcademicYear,
    parseValidStudyPrograms,
    partitionByCampus,
    resolveCampus,
} from "@leonardo/auth/feide";
import { type DbRelations, schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { describe, expect, it } from "vitest";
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
                slug: "digital-forretningsutvikling",
                name: "Digital forretningsutvikling",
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
                slug: "digital-forretningsutvikling",
                feideCode: "ITBAITBEDR",
                displayName: "Digital Forretningsutvikling",
                type: "bachelor",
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
        .innerJoin(
            schema.group,
            eq(schema.group.slug, schema.groupMembership.groupSlug),
        )
        .where(eq(schema.groupMembership.userId, userId));

    return rows
        .map((r) => r.slug)
        .filter((slug) => /^\d{4}$/.test(slug))
        .sort();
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

describe("currentAcademicYear", () => {
    it("rolls over in August, not in January", () => {
        expect(currentAcademicYear(new Date("2026-08-01T00:00:00Z"))).toBe(
            2026,
        );
        expect(currentAcademicYear(new Date("2026-12-31T00:00:00Z"))).toBe(
            2026,
        );
        expect(currentAcademicYear(new Date("2027-03-15T00:00:00Z"))).toBe(
            2026,
        );
        expect(currentAcademicYear(new Date("2027-07-31T00:00:00Z"))).toBe(
            2026,
        );
    });
});

describe("deriving a cohort", () => {
    integrationTest(
        "takes the year from the cohort the member already has",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.group)
                .values({
                    slug: "2025",
                    name: "2025",
                    type: "STUDYYEAR",
                    finesInfo: "",
                    finesActivated: false,
                })
                .onConflictDoNothing();
            await ctx.db
                .insert(schema.groupMembership)
                .values({ userId: user.id, groupSlug: "2025", role: "member" });

            await signInWithFeide(ctx.db, user.id, [
                prg("ITBAITBEDR"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2025"]);

            const membership = await membershipFor(
                ctx.db,
                user.id,
                "ITBAITBEDR",
            );
            expect(membership?.startYear).toBe(2025);
            expect(membership?.source).toBe("derived");
        },
    );

    integrationTest(
        "does not depend on the order Feide lists the programmes in",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("ITBAITBEDR"),
                kull("BIDATA", "2023H"),
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            const forward = await cohortGroupsOf(ctx.db, user.id);

            const other = await ctx.utils.createTestUser();
            await signInWithFeide(ctx.db, other.id, [
                kull("BIDATA", "2023H"),
                prg("BIDATA"),
                prg("ITBAITBEDR"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await cohortGroupsOf(ctx.db, other.id)).toEqual(forward);
        },
    );

    integrationTest(
        "is replaced when Feide later reports a real cohort",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2026"]);

            await signInWithFeide(ctx.db, user.id, [
                kull("BIDATA", "2024H"),
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2024"]);

            const membership = await membershipFor(ctx.db, user.id, "BIDATA");
            expect(membership?.startYear).toBe(2024);
            expect(membership?.source).toBe("feide");
        },
    );

    integrationTest(
        "never overwrites a correction made by hand",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            await ctx.db
                .update(schema.studyProgramMembership)
                .set({ startYear: 2024, startYearSource: "manual" })
                .where(eq(schema.studyProgramMembership.userId, user.id));

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            const membership = await membershipFor(ctx.db, user.id, "BIDATA");
            expect(membership?.startYear).toBe(2024);
            expect(membership?.source).toBe("manual");
        },
    );

    integrationTest(
        "never overwrites a year carried over from an earlier system",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            await ctx.db
                .update(schema.studyProgramMembership)
                .set({ startYear: 2022, startYearSource: "migrated" })
                .where(eq(schema.studyProgramMembership.userId, user.id));

            await signInWithFeide(ctx.db, user.id, [
                prg("BIDATA"),
                ...trondheimCourses.map(emne),
            ]);

            const membership = await membershipFor(ctx.db, user.id, "BIDATA");
            expect(membership?.startYear).toBe(2022);
            expect(membership?.source).toBe("migrated");
        },
    );

    integrationTest(
        "uses the previous intake for a member registering in spring",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(
                ctx.db,
                user.id,
                [prg("ITBAITBEDR"), ...trondheimCourses.map(emne)],
                new Date("2027-03-01T12:00:00Z"),
            );

            expect(await cohortGroupsOf(ctx.db, user.id)).toEqual(["2026"]);
        },
    );

    integrationTest(
        "fills a row that already exists without a year",
        async ({ ctx }) => {
            await seedProgrammes(ctx.db);
            const user = await ctx.utils.createTestUser();

            const [programme] = await ctx.db
                .select({ id: schema.studyProgram.id })
                .from(schema.studyProgram)
                .where(eq(schema.studyProgram.feideCode, "ITBAITBEDR"))
                .limit(1);

            await ctx.db.insert(schema.studyProgramMembership).values({
                userId: user.id,
                studyProgramId: programme?.id as number,
                startYear: null,
                startYearSource: null,
            });

            await signInWithFeide(ctx.db, user.id, [
                prg("ITBAITBEDR"),
                ...trondheimCourses.map(emne),
            ]);

            const membership = await membershipFor(
                ctx.db,
                user.id,
                "ITBAITBEDR",
            );
            expect(membership?.startYear).toBe(2026);
            expect(membership?.source).toBe("derived");
        },
    );
});
