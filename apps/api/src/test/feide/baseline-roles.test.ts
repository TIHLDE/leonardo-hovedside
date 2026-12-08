import { syncBaselineRoles } from "@leonardo/auth/feide";
import { type DbRelations, schema } from "@leonardo/db";
import { eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("syncBaselineRoles", () => {
    const OUTSIDE_WINDOW = new Date("2026-10-01T09:00:00Z");
    const INSIDE_WINDOW = new Date("2026-08-20T09:00:00Z");

    const seedRoles = async (db: NodePgDatabase<DbRelations>) => {
        await db
            .insert(schema.role)
            .values([{ name: "member" }, { name: "alumni" }])
            .onConflictDoNothing();

        const rows = await db
            .select({ id: schema.role.id, name: schema.role.name })
            .from(schema.role)
            .where(inArray(schema.role.name, ["member", "alumni"]));

        const byName = new Map(rows.map((r) => [r.name, r.id]));
        const member = byName.get("member");
        const alumni = byName.get("alumni");
        if (member === undefined || alumni === undefined) {
            throw new Error("Could not seed baseline roles");
        }
        return { member, alumni };
    };

    const rolesOf = async (db: NodePgDatabase<DbRelations>, userId: string) => {
        const rows = await db
            .select({ name: schema.role.name })
            .from(schema.userRole)
            .innerJoin(schema.role, eq(schema.role.id, schema.userRole.roleId))
            .where(eq(schema.userRole.userId, userId));
        return rows.map((r) => r.name).sort();
    };

    integrationTest(
        "keeps member when Feide reports nothing and we never saw them enrolled",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db
                .insert(schema.group)
                .values({
                    slug: "index",
                    name: "Index",
                    type: "SUBGROUP",
                    finesInfo: "",
                    finesActivated: false,
                })
                .onConflictDoNothing();

            await ctx.db
                .insert(schema.groupMembership)
                .values({
                    userId: user.id,
                    groupSlug: "index",
                    role: "member",
                })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "demotes to alumni once a study programme proves they were enrolled",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            const [program] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "digital-forretningsutvikling",
                    feideCode: "ITBAITBEDR",
                    displayName: "Digital forretningsutvikling",
                    type: "bachelor",
                })
                .returning();
            if (!program) throw new Error("Could not seed study programme");

            await ctx.db.insert(schema.studyProgramMembership).values({
                userId: user.id,
                studyProgramId: program.id,
                startYear: 2021,
                startYearSource: "feide",
                feideActive: false,
            });

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false, [], OUTSIDE_WINDOW),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["alumni"]);
        },
    );

    integrationTest(
        "keeps member when the only programme row is a registration guess",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            const [program] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "digital-forretningsutvikling",
                    feideCode: "ITBAITBEDR",
                    displayName: "Digital forretningsutvikling",
                    type: "bachelor",
                })
                .returning();
            if (!program) throw new Error("Could not seed study programme");

            await ctx.db.insert(schema.studyProgramMembership).values({
                userId: user.id,
                studyProgramId: program.id,
                startYear: 2026,
                startYearSource: "derived",
            });

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "restores member when Feide reports an active programme again",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.alumni })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, true),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "keeps member when an inactive programme is still inside its length",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2025,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "makes a first-year a member on an inactive first reading",
        async ({ ctx }) => {
            await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "dataingenior",
                            startYear: 2026,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "demotes when every inactive programme is past its length",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2020,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["alumni"]);
        },
    );

    integrationTest(
        "keeps member while one of several programmes is still running",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2020,
                            active: false,
                        },
                        {
                            programSlug: "digital-samhandling",
                            startYear: 2026,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "takes nothing away inside the semester registration window",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2020,
                            active: false,
                        },
                    ],
                    INSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "keeps member when an empty answer meets an unfinished programme",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            const [program] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "digital-forretningsutvikling",
                    feideCode: "ITBAITBEDR",
                    displayName: "Digital forretningsutvikling",
                    type: "bachelor",
                })
                .returning();
            if (!program) throw new Error("Could not seed study programme");

            await ctx.db.insert(schema.studyProgramMembership).values({
                userId: user.id,
                studyProgramId: program.id,
                startYear: 2025,
                startYearSource: "feide",
                feideActive: false,
            });

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false, [], OUTSIDE_WINDOW),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "gives nothing back on an inactive reading it cannot place",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.alumni })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: null,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["alumni"]);
        },
    );

    integrationTest(
        "withholds the verdict when one programme cannot be placed",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.member })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2020,
                            active: false,
                        },
                        {
                            programSlug: "digital-samhandling",
                            startYear: null,
                            active: false,
                        },
                    ],
                    OUTSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["member"]);
        },
    );

    integrationTest(
        "hands nothing back inside the semester registration window",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: roles.alumni })
                .onConflictDoNothing();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(
                    tx,
                    user.id,
                    false,
                    [
                        {
                            programSlug: "digital-forretningsutvikling",
                            startYear: 2025,
                            active: false,
                        },
                    ],
                    INSIDE_WINDOW,
                ),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual(["alumni"]);
        },
    );

    integrationTest(
        "leaves a stranger with neither role untouched",
        async ({ ctx }) => {
            await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual([]);
        },
    );

    integrationTest(
        "does not touch roles other than the baseline pair",
        async ({ ctx }) => {
            const roles = await seedRoles(ctx.db);
            const user = await ctx.utils.createTestUser();

            const [adminRole] = await ctx.db
                .insert(schema.role)
                .values({ name: "admin-test" })
                .onConflictDoNothing()
                .returning();
            if (!adminRole) throw new Error("Could not seed extra role");

            await ctx.db.insert(schema.userRole).values([
                { userId: user.id, roleId: roles.member },
                { userId: user.id, roleId: adminRole.id },
            ]);

            await ctx.db.transaction((tx) =>
                syncBaselineRoles(tx, user.id, false),
            );

            expect(await rolesOf(ctx.db, user.id)).toEqual([
                "admin-test",
                "member",
            ]);
        },
    );
});
