import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import type { IntegrationTestContext } from "~/test/config/integration";
import { integrationTest } from "~/test/config/integration";

const cohortGroupsOf = async (
    db: IntegrationTestContext["db"],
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
                eq(schema.group.type, "STUDYYEAR"),
            ),
        );
    return rows.map((r) => r.slug).sort();
};

describe("PATCH /api/user/:id/study-year", () => {
    integrationTest("requires users:manage", async ({ ctx }) => {
        const caller = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(caller, ["users:view"]);
        const client = await ctx.utils.clientForUser(caller);

        const target = await ctx.utils.createTestUser();

        const res = await client.api.user[":id"]["study-year"].$patch({
            param: { id: target.id },
            json: { startYear: 2024 },
        });

        expect(res.status).toBe(403);
    });

    integrationTest(
        "moves the cohort group and records the correction",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const study = await ctx.utils.createTestGroup({
                slug: "dataingenior",
                name: "Dataingeniør",
                type: "STUDY",
            });
            await ctx.db.insert(schema.studyProgram).values({
                slug: "dataingenior",
                feideCode: "BIDATA",
                displayName: "Dataingeniør",
                type: "bachelor",
            });

            const target = await ctx.utils.createTestUser();
            const old = await ctx.utils.createTestGroup({
                slug: "2026",
                name: "2026",
                type: "STUDYYEAR",
            });
            await ctx.db.insert(schema.groupMembership).values([
                { userId: target.id, groupSlug: study.slug, role: "member" },
                { userId: target.id, groupSlug: old.slug, role: "member" },
            ]);

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: { startYear: 2024 },
            });
            expect(res.status).toBe(200);

            expect(await cohortGroupsOf(ctx.db, target.id)).toEqual(["2024"]);

            const [membership] = await ctx.db
                .select({
                    startYear: schema.studyProgramMembership.startYear,
                    source: schema.studyProgramMembership.startYearSource,
                })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, target.id));

            expect(membership?.startYear).toBe(2024);
            expect(membership?.source).toBe("manual");
        },
    );

    integrationTest(
        "creates the cohort group when the intake is new",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const target = await ctx.utils.createTestUser();

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: { startYear: 2019 },
            });
            expect(res.status).toBe(200);

            const [created] = await ctx.db
                .select({ type: schema.group.type })
                .from(schema.group)
                .where(eq(schema.group.slug, "2019"));

            expect(created?.type).toBe("STUDYYEAR");
            expect(await cohortGroupsOf(ctx.db, target.id)).toEqual(["2019"]);
        },
    );

    integrationTest("clears the cohort when given null", async ({ ctx }) => {
        const admin = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
        const client = await ctx.utils.clientForUser(admin);

        const target = await ctx.utils.createTestUser();
        const cohort = await ctx.utils.createTestGroup({
            slug: "2026",
            name: "2026",
            type: "STUDYYEAR",
        });
        await ctx.db.insert(schema.groupMembership).values({
            userId: target.id,
            groupSlug: cohort.slug,
            role: "member",
        });

        const res = await client.api.user[":id"]["study-year"].$patch({
            param: { id: target.id },
            json: { startYear: null },
        });
        expect(res.status).toBe(200);

        expect(await cohortGroupsOf(ctx.db, target.id)).toEqual([]);
    });

    integrationTest(
        "rejects a year outside the sane window",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const target = await ctx.utils.createTestUser();

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: { startYear: 1899 },
            });

            expect(res.status).toBe(400);
        },
    );

    integrationTest("404s for a user that does not exist", async ({ ctx }) => {
        const admin = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
        const client = await ctx.utils.clientForUser(admin);

        const res = await client.api.user[":id"]["study-year"].$patch({
            param: { id: "does-not-exist" },
            json: { startYear: 2024 },
        });

        expect(res.status).toBe(404);
    });

    integrationTest(
        "corrects only the programme the member is on now",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            await ctx.utils.createTestGroup({
                slug: "dataingenior",
                name: "Dataingeniør",
                type: "STUDY",
            });
            await ctx.utils.createTestGroup({
                slug: "digital-samhandling",
                name: "Digital transformasjon",
                type: "STUDY",
            });
            await ctx.utils.createTestGroup({
                slug: "2023",
                name: "2023",
                type: "STUDYYEAR",
            });

            const [bachelor] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "dataingenior",
                    feideCode: "BIDATA",
                    displayName: "Dataingeniør",
                    type: "bachelor",
                })
                .returning({ id: schema.studyProgram.id });
            const [master] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "digital-samhandling",
                    feideCode: "ITMAIKTSA",
                    displayName: "Digital Samhandling",
                    type: "master",
                })
                .returning({ id: schema.studyProgram.id });

            const target = await ctx.utils.createTestUser();
            await ctx.db.insert(schema.groupMembership).values([
                {
                    userId: target.id,
                    groupSlug: "dataingenior",
                    role: "member",
                },
                {
                    userId: target.id,
                    groupSlug: "digital-samhandling",
                    role: "member",
                },
                { userId: target.id, groupSlug: "2023", role: "member" },
            ]);
            await ctx.db.insert(schema.studyProgramMembership).values([
                {
                    userId: target.id,
                    studyProgramId: bachelor?.id as number,
                    startYear: 2023,
                    startYearSource: "derived",
                    feideActive: false,
                },
                {
                    userId: target.id,
                    studyProgramId: master?.id as number,
                    startYear: 2026,
                    startYearSource: "derived",
                    feideActive: true,
                },
            ]);

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: { startYear: 2025 },
            });
            expect(res.status).toBe(200);

            const rows = await ctx.db
                .select({
                    programme: schema.studyProgram.slug,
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
                .where(eq(schema.studyProgramMembership.userId, target.id));

            expect(
                rows.find((r) => r.programme === "digital-samhandling"),
            ).toEqual({
                programme: "digital-samhandling",
                startYear: 2025,
                source: "manual",
            });

            expect(rows.find((r) => r.programme === "dataingenior")).toEqual({
                programme: "dataingenior",
                startYear: 2023,
                source: "derived",
            });

            expect(await cohortGroupsOf(ctx.db, target.id)).toEqual(["2023"]);
        },
    );

    integrationTest(
        "can be aimed at a programme the member has left",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            await ctx.utils.createTestGroup({
                slug: "dataingenior",
                name: "Dataingeniør",
                type: "STUDY",
            });
            await ctx.utils.createTestGroup({
                slug: "digital-samhandling",
                name: "Digital transformasjon",
                type: "STUDY",
            });
            await ctx.utils.createTestGroup({
                slug: "2023",
                name: "2023",
                type: "STUDYYEAR",
            });

            const [bachelor] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "dataingenior",
                    feideCode: "BIDATA",
                    displayName: "Dataingeniør",
                    type: "bachelor",
                })
                .returning({ id: schema.studyProgram.id });
            const [master] = await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "digital-samhandling",
                    feideCode: "ITMAIKTSA",
                    displayName: "Digital Samhandling",
                    type: "master",
                })
                .returning({ id: schema.studyProgram.id });

            const target = await ctx.utils.createTestUser();
            await ctx.db.insert(schema.groupMembership).values([
                {
                    userId: target.id,
                    groupSlug: "dataingenior",
                    role: "member",
                },
                {
                    userId: target.id,
                    groupSlug: "digital-samhandling",
                    role: "member",
                },
                { userId: target.id, groupSlug: "2023", role: "member" },
            ]);
            await ctx.db.insert(schema.studyProgramMembership).values([
                {
                    userId: target.id,
                    studyProgramId: bachelor?.id as number,
                    startYear: 2023,
                    startYearSource: "derived",
                    feideActive: false,
                },
                {
                    userId: target.id,
                    studyProgramId: master?.id as number,
                    startYear: 2026,
                    startYearSource: "derived",
                    feideActive: true,
                },
            ]);

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: { startYear: 2022, studyProgramSlug: "dataingenior" },
            });
            expect(res.status).toBe(200);

            const rows = await ctx.db
                .select({
                    programme: schema.studyProgram.slug,
                    startYear: schema.studyProgramMembership.startYear,
                })
                .from(schema.studyProgramMembership)
                .innerJoin(
                    schema.studyProgram,
                    eq(
                        schema.studyProgram.id,
                        schema.studyProgramMembership.studyProgramId,
                    ),
                )
                .where(eq(schema.studyProgramMembership.userId, target.id));

            expect(
                rows.find((r) => r.programme === "dataingenior")?.startYear,
            ).toBe(2022);
            expect(
                rows.find((r) => r.programme === "digital-samhandling")
                    ?.startYear,
            ).toBe(2026);

            expect(await cohortGroupsOf(ctx.db, target.id)).toEqual(["2022"]);
        },
    );

    integrationTest(
        "rejects a programme the member has no tie to",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const target = await ctx.utils.createTestUser();

            const res = await client.api.user[":id"]["study-year"].$patch({
                param: { id: target.id },
                json: {
                    startYear: 2024,
                    studyProgramSlug: "digital-samhandling",
                },
            });

            expect(res.status).toBe(400);
        },
    );
});
