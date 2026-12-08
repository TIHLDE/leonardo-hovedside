import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { buildSignature } from "~/lib/application/service";
import type { IntegrationTestContext } from "~/test/config/integration";
import { integrationTest } from "~/test/config/integration";

const seedStudyGroups = async (ctx: IntegrationTestContext) => {
    await ctx.db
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
                slug: "2023",
                name: "2023",
                type: "STUDYYEAR",
                finesInfo: "",
                finesActivated: false,
            },
            {
                slug: "2021",
                name: "2021",
                type: "STUDYYEAR",
                finesInfo: "",
                finesActivated: false,
            },
        ])
        .onConflictDoNothing();
};

const joinGroups = async (
    ctx: IntegrationTestContext,
    userId: string,
    slugs: string[],
) => {
    await ctx.db
        .insert(schema.groupMembership)
        .values(
            slugs.map((groupSlug) => ({
                userId,
                groupSlug,
                role: "member" as const,
            })),
        )
        .onConflictDoNothing();
};

const createMemberWithUsername = async (
    ctx: IntegrationTestContext,
    username: string,
) => {
    const user = await ctx.utils.createTestUser();
    await ctx.db
        .update(schema.user)
        .set({ username })
        .where(eq(schema.user.id, user.id));
    return user;
};

describe("buildSignature", () => {
    integrationTest(
        "signs a Lepton-migrated member from their groups alone",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            const user = await createMemberWithUsername(ctx, "natalict");
            await joinGroups(ctx, user.id, ["dataingenior", "2023"]);

            const rows = await ctx.db
                .select({ userId: schema.studyProgramMembership.userId })
                .from(schema.studyProgramMembership);
            expect(rows).toEqual([]);

            const signature = await buildSignature(ctx, user.id);

            expect(signature).toBe(`natalict: Dataingeniør - 2023`);
        },
    );

    integrationTest(
        "uses the most recent cohort when a member has several",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            const user = await createMemberWithUsername(ctx, "natalict");
            await joinGroups(ctx, user.id, ["dataingenior", "2021", "2023"]);

            const signature = await buildSignature(ctx, user.id);

            expect(signature).toBe(`natalict: Dataingeniør - 2023`);
        },
    );

    integrationTest(
        "never signs anyone with the literal string null",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            const user = await createMemberWithUsername(ctx, "natalict");
            await joinGroups(ctx, user.id, ["dataingenior"]);

            const signature = await buildSignature(ctx, user.id);

            expect(signature).not.toContain("null");
            expect(signature).toBe(`natalict: Dataingeniør`);
        },
    );

    integrationTest(
        "falls back to the username when there is no study at all",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            const user = await createMemberWithUsername(ctx, "natalict");

            const signature = await buildSignature(ctx, user.id);

            expect(signature).toBe("natalict");
        },
    );

    integrationTest(
        "falls back to the display name when there is no username either",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            const user = await ctx.utils.createTestUser();
            await joinGroups(ctx, user.id, ["dataingenior", "2023"]);

            const signature = await buildSignature(ctx, user.id);

            expect(signature).toBe(`${user.name}: Dataingeniør - 2023`);
        },
    );

    integrationTest(
        "ignores groups that are neither study nor cohort",
        async ({ ctx }) => {
            await seedStudyGroups(ctx);
            await ctx.db.insert(schema.group).values({
                slug: "promo",
                name: "Promo",
                type: "SUBGROUP",
                finesInfo: "",
                finesActivated: false,
            });

            const user = await createMemberWithUsername(ctx, "natalict");
            await joinGroups(ctx, user.id, ["promo", "dataingenior", "2023"]);

            const signature = await buildSignature(ctx, user.id);

            expect(signature).toBe(`natalict: Dataingeniør - 2023`);
        },
    );
});
