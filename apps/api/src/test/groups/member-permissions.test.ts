import { getUserPermissions } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("group member permissions", () => {
    describe("granting", () => {
        integrationTest(
            "every member holds the scoped list, and loses it on leaving",
            async ({ ctx }) => {
                const member = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ memberPermissions: ["events:create"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: member.id,
                    groupSlug: group.slug,
                });

                const asMember = await getUserPermissions(ctx, member.id);
                expect(asMember).toContain(`events:create@group:${group.slug}`);
                expect(asMember).not.toContain("events:create");

                await ctx.db
                    .delete(schema.groupMembership)
                    .where(eq(schema.groupMembership.userId, member.id));

                const afterLeaving = await getUserPermissions(ctx, member.id);
                expect(afterLeaving).not.toContain(
                    `events:create@group:${group.slug}`,
                );
            },
            500_000,
        );

        integrationTest(
            "the global list is unscoped, and reaches every group",
            async ({ ctx }) => {
                const member = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ memberGlobalPermissions: ["forms:manage"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: member.id,
                    groupSlug: group.slug,
                });

                expect(await getUserPermissions(ctx, member.id)).toContain(
                    "forms:manage",
                );
            },
            500_000,
        );

        integrationTest(
            "the leader holds the member list on top of their own",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({
                        memberPermissions: ["events:create"],
                        leaderPermissions: ["events:delete"],
                    })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });

                const permissions = await getUserPermissions(ctx, leader.id);
                expect(permissions).toContain(
                    `events:create@group:${group.slug}`,
                );
                expect(permissions).toContain(
                    `events:delete@group:${group.slug}`,
                );
            },
            500_000,
        );
    });

    describe("editing", () => {
        integrationTest(
            "the scoped list refuses what cannot apply to a single group",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(admin, ["root"]);
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                const refused = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: ["galleries:manage"],
                        globalPermissions: [],
                    },
                });
                expect(refused.status).toBe(400);

                const global = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: [],
                        globalPermissions: ["galleries:manage"],
                    },
                });
                expect(global.status).toBe(200);
            },
            500_000,
        );

        integrationTest(
            "a leader can set the scoped list from what they hold for the group",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });
                await ctx.utils.giveUserPermissions(leader, ["forms:manage"]);

                const response = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: ["forms:manage"],
                        globalPermissions: [],
                    },
                });

                expect(response.status).toBe(200);
                const json = await response.json();
                expect(json.permissions).toEqual(["forms:manage"]);
                expect(json.globalPermissions).toEqual([]);
            },
            500_000,
        );

        integrationTest(
            "a group-scoped holder cannot promote it to the whole of Leonardo",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ leaderPermissions: ["forms:manage"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });

                const scoped = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: ["forms:manage"],
                        globalPermissions: [],
                    },
                });
                expect(scoped.status).toBe(200);

                const global = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: [],
                        globalPermissions: ["forms:manage"],
                    },
                });
                expect(global.status).toBe(403);
            },
            500_000,
        );

        integrationTest(
            "a global holder can set the global list",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, [
                    "roles:create",
                    "forms:manage",
                ]);

                const response = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: [],
                        globalPermissions: ["forms:manage"],
                    },
                });

                expect(response.status).toBe(200);
                expect((await response.json()).globalPermissions).toEqual([
                    "forms:manage",
                ]);
            },
            500_000,
        );

        integrationTest(
            "an outsider cannot read or write them",
            async ({ ctx }) => {
                const outsider = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(outsider);
                const group = await ctx.utils.createTestGroup();

                const read = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$get({ param: { groupSlug: group.slug } });
                expect(read.status).toBe(403);

                const write = await client.api.groups[":groupSlug"][
                    "member-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: [], globalPermissions: [] },
                });
                expect(write.status).toBe(403);
            },
            500_000,
        );
    });
});
