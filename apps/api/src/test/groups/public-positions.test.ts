import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("public group positions", () => {
    integrationTest(
        "anyone sees verv, holders and the shared e-mail, but no permissions",
        async ({ ctx }) => {
            const group = await ctx.utils.createTestGroup({ type: "BOARD" });
            const holder = await ctx.utils.createTestUser();
            await ctx.db.insert(schema.groupPosition).values({
                groupSlug: group.slug,
                name: "Websjef",
                sortOrder: 1,
            });
            const [leader] = await ctx.db
                .insert(schema.groupPosition)
                .values({
                    groupSlug: group.slug,
                    name: "Leder",
                    description: "Leder styret",
                    contactEmail: "leder@example.com",
                    permissions: ["root"],
                })
                .returning();
            if (!leader) throw new Error("position missing");
            await ctx.db
                .insert(schema.groupPositionHolder)
                .values({ positionId: leader.id, userId: holder.id });

            const response = await ctx.utils
                .client()
                .api.groups[":groupSlug"].positions.public.$get({
                    param: { groupSlug: group.slug },
                });
            expect(response.status).toBe(200);
            const positions = await response.json();

            expect(positions.map((p) => p.name)).toEqual(["Leder", "Websjef"]);
            expect(positions[0]).toEqual({
                id: leader.id,
                name: "Leder",
                description: "Leder styret",
                contactEmail: "leder@example.com",
                holders: [{ name: holder.name, image: null }],
            });
            expect(positions[1]?.holders).toEqual([]);
            expect(JSON.stringify(positions)).not.toContain("root");
            expect(JSON.stringify(positions)).not.toContain(holder.id);
        },
    );

    integrationTest(
        "a private group stays closed and an unknown one is missing",
        async ({ ctx }) => {
            const group = await ctx.utils.createTestGroup({ type: "private" });
            const client = ctx.utils.client();

            const closed = await client.api.groups[
                ":groupSlug"
            ].positions.public.$get({ param: { groupSlug: group.slug } });
            expect(closed.status).toBe(403);

            const missing = await client.api.groups[
                ":groupSlug"
            ].positions.public.$get({ param: { groupSlug: "finnes-ikke" } });
            expect(missing.status).toBe(404);
        },
    );

    integrationTest(
        "a leader can set and clear the shared e-mail",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(leader);
            const group = await ctx.utils.createTestGroup();
            await ctx.db.insert(schema.groupMembership).values({
                userId: leader.id,
                groupSlug: group.slug,
                role: "leader",
            });

            const created = await client.api.groups[
                ":groupSlug"
            ].positions.$post({
                param: { groupSlug: group.slug },
                json: {
                    name: "Kasserer",
                    permissions: [],
                    scope: "group",
                    contactEmail: "kasse@example.com",
                },
            });
            expect(created.status).toBe(201);
            const { id } = await created.json();

            const cleared = await client.api.groups[":groupSlug"].positions[
                ":positionId"
            ].$patch({
                param: { groupSlug: group.slug, positionId: id },
                json: { contactEmail: null },
            });
            expect(cleared.status).toBe(200);
            const stored = await ctx.db.query.groupPosition.findFirst({
                where: { id },
            });
            expect(stored?.contactEmail).toBeNull();
        },
    );
});
