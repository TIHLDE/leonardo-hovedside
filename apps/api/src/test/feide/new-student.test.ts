import {
    applyFeideStudyPrograms,
    parseValidStudyPrograms,
    partitionByCampus,
    resolveCampus,
} from "@leonardo/auth/feide";
import { type DbRelations, schema } from "@leonardo/db";
import { and, eq, inArray } from "drizzle-orm";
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

const firstSemester = ["INGT1002", "IMAT1002", "IDATT1003", "IDATT1004"];

type FeideGroups = Parameters<typeof parseValidStudyPrograms>[0];

const seedProgramme = async (db: NodePgDatabase<DbRelations>) => {
    await db
        .insert(schema.group)
        .values({
            slug: "dataingenior",
            name: "Dataingeniør",
            type: "STUDY",
            finesInfo: "",
            finesActivated: false,
        })
        .onConflictDoNothing();

    await db
        .insert(schema.studyProgram)
        .values({
            slug: "dataingenior",
            feideCode: "BIDATA",
            displayName: "Dataingeniør",
            type: "bachelor",
        })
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
    now = new Date(),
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

const groupSlugsOf = async (
    db: NodePgDatabase<DbRelations>,
    userId: string,
) => {
    const rows = await db
        .select({ slug: schema.groupMembership.groupSlug })
        .from(schema.groupMembership)
        .where(eq(schema.groupMembership.userId, userId));
    return rows.map((r) => r.slug).sort();
};

const rolesOf = async (db: NodePgDatabase<DbRelations>, userId: string) => {
    const rows = await db
        .select({ name: schema.role.name })
        .from(schema.userRole)
        .innerJoin(schema.role, eq(schema.role.id, schema.userRole.roleId))
        .where(eq(schema.userRole.userId, userId));
    return rows.map((r) => r.name).sort();
};

describe("a student with no prior Leonardo account", () => {
    integrationTest(
        "lands in both the study and the cohort group when Feide gives a kull",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([]);
            expect(await rolesOf(ctx.db, user.id)).toEqual([]);

            await signInWithFeide(ctx.db, user.id, [
                kull("BIDATA", "2026H"),
                prg("BIDATA"),
                ...firstSemester.map(emne),
            ]);

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([
                "2026",
                "dataingenior",
            ]);
            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);

            const [membership] = await ctx.db
                .select({
                    startYear: schema.studyProgramMembership.startYear,
                    campus: schema.studyProgramMembership.confirmedCampus,
                })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, user.id));

            expect(membership?.startYear).toBe(2026);
            expect(membership?.campus).toBe("trondheim");
        },
    );

    integrationTest(
        "creates the cohort group for an intake nobody has joined before",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            const before = await ctx.db
                .select({ slug: schema.group.slug })
                .from(schema.group)
                .where(eq(schema.group.slug, "2026"));
            expect(before).toEqual([]);

            await signInWithFeide(ctx.db, user.id, [
                kull("BIDATA", "2026H"),
                ...firstSemester.map(emne),
            ]);

            const [created] = await ctx.db
                .select({ slug: schema.group.slug, type: schema.group.type })
                .from(schema.group)
                .where(eq(schema.group.slug, "2026"));

            expect(created?.type).toBe("STUDYYEAR");
        },
    );

    integrationTest(
        "falls back to the current intake when Feide omits the kull",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(
                ctx.db,
                user.id,
                [prg("BIDATA"), ...firstSemester.map(emne)],
                new Date("2026-08-15T12:00:00Z"),
            );

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([
                "2026",
                "dataingenior",
            ]);
            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);

            const [membership] = await ctx.db
                .select({
                    startYear: schema.studyProgramMembership.startYear,
                    source: schema.studyProgramMembership.startYearSource,
                })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, user.id));

            expect(membership?.startYear).toBe(2026);
            expect(membership?.source).toBe("derived");
        },
    );

    integrationTest(
        "is given no intake at all when the membership has lapsed",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(
                ctx.db,
                user.id,
                [
                    { ...prg("BIDATA"), membership: { active: false } },
                    ...firstSemester.map(emne),
                ],
                new Date("2026-08-15T12:00:00Z"),
            );

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([
                "dataingenior",
            ]);

            const [membership] = await ctx.db
                .select({
                    startYear: schema.studyProgramMembership.startYear,
                    source: schema.studyProgramMembership.startYearSource,
                })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, user.id));

            expect(membership).toBeDefined();
            expect(membership?.startYear).toBeNull();
            expect(membership?.source).toBeNull();

            const invented = await ctx.db
                .select({ slug: schema.group.slug })
                .from(schema.group)
                .where(eq(schema.group.type, "STUDYYEAR"));
            expect(invented).toEqual([]);
        },
    );

    integrationTest(
        "is kept out entirely when the courses place them at another campus",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                kull("BIDATA", "2026H"),
                emne("INGG1002"),
                emne("IMAG1002"),
                emne("IDATG1003"),
            ]);

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([]);
            expect(await rolesOf(ctx.db, user.id)).toEqual([]);

            const memberships = await ctx.db
                .select({ userId: schema.studyProgramMembership.userId })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, user.id));
            expect(memberships).toEqual([]);
        },
    );

    integrationTest(
        "does not become alumni on a first login that finds nothing",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                prg("MTDT"),
                emne("TDT4100"),
            ]);

            expect(await rolesOf(ctx.db, user.id)).toEqual([]);
            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([]);
        },
    );

    integrationTest(
        "keeps its groups when a later login no longer reports the programme",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(
                ctx.db,
                user.id,
                [kull("BIDATA", "2023H"), ...firstSemester.map(emne)],
                new Date("2023-10-01T09:00:00Z"),
            );

            await signInWithFeide(
                ctx.db,
                user.id,
                [
                    {
                        ...kull("BIDATA", "2023H"),
                        membership: { active: false },
                    },
                    ...firstSemester.map(emne),
                ],
                new Date("2026-10-01T09:00:00Z"),
            );

            expect(await groupSlugsOf(ctx.db, user.id)).toEqual([
                "2023",
                "dataingenior",
            ]);
            expect(await rolesOf(ctx.db, user.id)).toEqual(["alumni"]);
        },
    );
});

describe("the groups a new student's priority depends on", () => {
    integrationTest(
        "matches a pool that requires both study and cohort group",
        async ({ ctx }) => {
            await seedProgramme(ctx.db);
            const user = await ctx.utils.createTestUser();

            await signInWithFeide(ctx.db, user.id, [
                kull("BIDATA", "2026H"),
                ...firstSemester.map(emne),
            ]);

            const pool = ["dataingenior", "2026"];
            const held = await ctx.db
                .select({ slug: schema.groupMembership.groupSlug })
                .from(schema.groupMembership)
                .where(
                    and(
                        eq(schema.groupMembership.userId, user.id),
                        inArray(schema.groupMembership.groupSlug, pool),
                    ),
                );

            expect(held).toHaveLength(pool.length);
        },
    );
});
