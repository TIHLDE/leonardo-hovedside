import { getUserPermissions } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { updateGroupMemberRole } from "~/lib/group";
import { integrationTest } from "~/test/config/integration";

describe("group leader permissions", () => {
    describe("granting", () => {
        integrationTest(
            "the leader holds them scoped to the group, and loses them on stepping down",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ leaderPermissions: ["events:create"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });

                const asLeader = await getUserPermissions(ctx, leader.id);
                expect(asLeader).toContain(`events:create@group:${group.slug}`);
                expect(asLeader).not.toContain("events:create");

                await updateGroupMemberRole(
                    ctx,
                    leader.id,
                    group.slug,
                    "member",
                );

                const asMember = await getUserPermissions(ctx, leader.id);
                expect(asMember).not.toContain(
                    `events:create@group:${group.slug}`,
                );
            },
            500_000,
        );

        integrationTest(
            "an ordinary member of the group gets nothing from them",
            async ({ ctx }) => {
                const member = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ leaderPermissions: ["events:create"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: member.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const permissions = await getUserPermissions(ctx, member.id);
                expect(permissions).not.toContain(
                    `events:create@group:${group.slug}`,
                );
            },
            500_000,
        );
    });

    describe("editing", () => {
        integrationTest(
            "a «Tilganger» holder sets them, and can read them back",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, [
                    "roles:create",
                    "forms:manage",
                ]);

                const response = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: ["forms:manage"] },
                });

                expect(response.status).toBe(200);
                const json = await response.json();
                expect(json.permissions).toEqual(["forms:manage"]);
            },
            500_000,
        );

        integrationTest(
            "the group's own leader may read their row but not write it",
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

                const read = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$get({ param: { groupSlug: group.slug } });
                expect(read.status).toBe(200);

                const write = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: ["forms:manage"] },
                });
                expect(write.status).toBe(403);
            },
            500_000,
        );

        integrationTest(
            "an editor cannot hand out permissions they do not hold",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, ["roles:create"]);

                const response = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: ["events:payments:refund"] },
                });

                expect(response.status).toBe(403);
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
                    "leader-permissions"
                ].$get({ param: { groupSlug: group.slug } });
                expect(read.status).toBe(403);

                const write = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: [] },
                });
                expect(write.status).toBe(403);
            },
            500_000,
        );
    });

    describe("global permissions", () => {
        integrationTest(
            "the leader holds them unscoped, and loses them on stepping down",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ leaderGlobalPermissions: ["forms:manage"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });

                expect(await getUserPermissions(ctx, leader.id)).toContain(
                    "forms:manage",
                );

                await updateGroupMemberRole(
                    ctx,
                    leader.id,
                    group.slug,
                    "member",
                );

                expect(await getUserPermissions(ctx, leader.id)).not.toContain(
                    "forms:manage",
                );
            },
            500_000,
        );

        integrationTest(
            "an editor cannot grant them from a right they only hold for the group",
            async ({ ctx }) => {
                const editor = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(editor);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(editor, ["roles:create"]);
                await ctx.db
                    .update(schema.group)
                    .set({ memberPermissions: ["forms:manage"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: editor.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const scoped = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: ["forms:manage"] },
                });
                expect(scoped.status).toBe(200);

                const global = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: ["forms:manage"],
                        globalPermissions: ["forms:manage"],
                    },
                });
                expect(global.status).toBe(403);
            },
            500_000,
        );

        integrationTest(
            "omitting the list leaves it alone",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, [
                    "roles:create",
                    "forms:manage",
                ]);

                const granted = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: {
                        permissions: [],
                        globalPermissions: ["forms:manage"],
                    },
                });
                expect(granted.status).toBe(200);
                expect((await granted.json()).globalPermissions).toEqual([
                    "forms:manage",
                ]);

                const untouched = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: group.slug },
                    json: { permissions: [] },
                });
                expect((await untouched.json()).globalPermissions).toEqual([
                    "forms:manage",
                ]);
            },
            500_000,
        );
    });

    describe("title", () => {
        integrationTest(
            "it can be named, cleared, and left untouched",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, ["roles:create"]);

                const patch = (json: {
                    permissions: string[];
                    title?: string | null;
                }) =>
                    client.api.groups[":groupSlug"][
                        "leader-permissions"
                    ].$patch({ param: { groupSlug: group.slug }, json });

                const named = await patch({
                    permissions: [],
                    title: "President",
                });
                expect(named.status).toBe(200);
                expect((await named.json()).title).toBe("President");

                const untouched = await patch({ permissions: [] });
                expect((await untouched.json()).title).toBe("President");

                const read = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$get({ param: { groupSlug: group.slug } });
                expect((await read.json()).title).toBe("President");

                const cleared = await patch({ permissions: [], title: null });
                expect((await cleared.json()).title).toBeNull();
            },
            500_000,
        );
    });
});
