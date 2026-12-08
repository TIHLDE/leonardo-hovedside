import { syncBaselineRoles } from "@leonardo/auth/feide";
import { getUserPermissions } from "@leonardo/auth/rbac";
import { createTestingRole, getUserRoles } from "@leonardo/auth/roles";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import {
    addUserToGroup,
    removeUserFromGroup,
    updateGroupMemberRole,
} from "~/lib/group";
import { integrationTest } from "~/test/config/integration";

describe("group positions", () => {
    describe("create position guardrails", () => {
        integrationTest(
            "leader can create a group-scoped position with permissions they hold",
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

                const response = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Økonomiansvarlig",
                        permissions: ["forms:manage"],
                        scope: "group",
                    },
                });

                expect(response.status).toBe(201);
                const json = await response.json();
                expect(json.name).toBe("Økonomiansvarlig");
                expect(json.scope).toBe("group");
            },
            500_000,
        );

        integrationTest(
            "leader cannot grant permissions they do not hold",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });

                const response = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Sneaky",
                        permissions: ["events:payments:refund"],
                        scope: "group",
                    },
                });

                expect(response.status).toBe(403);
            },
            500_000,
        );

        integrationTest(
            "leader cannot create a global-scope position",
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

                const response = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Global Sneaky",
                        permissions: ["forms:manage"],
                        scope: "global",
                    },
                });

                expect(response.status).toBe(403);
            },
            500_000,
        );

        integrationTest(
            "roles:create holder can create a global position with held permissions",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                await ctx.utils.giveUserPermissions(admin, [
                    "roles:create",
                    "events:payments:refund",
                ]);

                const response = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Arrangementssjef",
                        permissions: ["events:payments:refund"],
                        scope: "global",
                    },
                });

                expect(response.status).toBe(201);
                const json = await response.json();
                expect(json.scope).toBe("global");
            },
            500_000,
        );
    });

    describe("permissions that cannot apply to a single group", () => {
        integrationTest(
            "are refused on a group-scoped verv, and only when the list changes",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(admin, ["root"]);
                const client = await ctx.utils.clientForUser(admin);
                const group = await ctx.utils.createTestGroup();

                const refused = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Redaktør",
                        permissions: ["forms:manage", "news:manage"],
                        scope: "group",
                    },
                });
                expect(refused.status).toBe(400);

                const global = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Redaktør",
                        permissions: ["news:manage"],
                        scope: "global",
                    },
                });
                expect(global.status).toBe(201);

                const [legacy] = await ctx.db
                    .insert(schema.groupPosition)
                    .values({
                        groupSlug: group.slug,
                        name: "Gammelt verv",
                        permissions: ["forms:manage", "news:manage"],
                        scope: "group",
                    })
                    .returning();
                if (!legacy) throw new Error("Failed to seed position");

                const renamed = await client.api.groups[":groupSlug"].positions[
                    ":positionId"
                ].$patch({
                    param: { groupSlug: group.slug, positionId: legacy.id },
                    json: { name: "Nytt navn" },
                });
                expect(renamed.status).toBe(200);

                const resaved = await client.api.groups[":groupSlug"].positions[
                    ":positionId"
                ].$patch({
                    param: { groupSlug: group.slug, positionId: legacy.id },
                    json: { permissions: ["forms:manage", "news:manage"] },
                });
                expect(resaved.status).toBe(400);
            },
            500_000,
        );

        integrationTest(
            "grant nothing when held for a group",
            async ({ ctx }) => {
                const user = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();
                await ctx.db
                    .update(schema.group)
                    .set({ memberPermissions: ["news:manage", "forms:manage"] })
                    .where(eq(schema.group.slug, group.slug));
                await ctx.db.insert(schema.groupMembership).values({
                    userId: user.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const permissions = await getUserPermissions(ctx, user.id);
                expect(permissions).toContain(
                    `forms:manage@group:${group.slug}`,
                );
                expect(permissions).not.toContain(
                    `news:manage@group:${group.slug}`,
                );
            },
            500_000,
        );
    });

    describe("assignment and permission resolution", () => {
        integrationTest(
            "assigned holder receives group-scoped permissions",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const member = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values([
                    {
                        userId: leader.id,
                        groupSlug: group.slug,
                        role: "leader",
                    },
                    {
                        userId: member.id,
                        groupSlug: group.slug,
                        role: "member",
                    },
                ]);
                await ctx.utils.giveUserPermissions(leader, ["forms:manage"]);

                const createResponse = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Bøtesjef",
                        permissions: ["forms:manage"],
                        scope: "group",
                    },
                });
                expect(createResponse.status).toBe(201);
                const position = await createResponse.json();

                const assignResponse = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: member.id },
                });
                expect(assignResponse.status).toBe(200);

                const permissions = await getUserPermissions(ctx, member.id);
                expect(permissions).toContain(
                    `forms:manage@group:${group.slug}`,
                );

                const unassignResponse = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders[":userId"].$delete({
                    param: {
                        groupSlug: group.slug,
                        positionId: position.id,
                        userId: member.id,
                    },
                });
                expect(unassignResponse.status).toBe(200);
                const after = await getUserPermissions(ctx, member.id);
                expect(after).not.toContain(`forms:manage@group:${group.slug}`);
            },
            500_000,
        );

        integrationTest(
            "a position can be shared by several holders",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const first = await ctx.utils.createTestUser();
                const second = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values([
                    {
                        userId: leader.id,
                        groupSlug: group.slug,
                        role: "leader",
                    },
                    { userId: first.id, groupSlug: group.slug, role: "member" },
                    {
                        userId: second.id,
                        groupSlug: group.slug,
                        role: "member",
                    },
                ]);
                await ctx.utils.giveUserPermissions(leader, ["forms:manage"]);

                const createResponse = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Økonomiansvarlig",
                        permissions: ["forms:manage"],
                        scope: "group",
                    },
                });
                const position = await createResponse.json();

                const assignFirst = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: first.id },
                });
                expect(assignFirst.status).toBe(200);

                const assignAgain = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: first.id },
                });
                expect(assignAgain.status).toBe(200);

                const assignSecond = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: second.id },
                });
                expect(assignSecond.status).toBe(200);

                const listResponse = await client.api.groups[
                    ":groupSlug"
                ].positions.$get({ param: { groupSlug: group.slug } });
                const positions = await listResponse.json();
                const shared = positions.find((p) => p.id === position.id);
                expect(
                    shared?.holders.map((holder) => holder.userId).sort(),
                ).toEqual([first.id, second.id].sort());

                for (const holder of [first, second]) {
                    const permissions = await getUserPermissions(
                        ctx,
                        holder.id,
                    );
                    expect(permissions).toContain(
                        `forms:manage@group:${group.slug}`,
                    );
                }
            },
            500_000,
        );

        integrationTest(
            "cannot assign a position to a non-member",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const outsider = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values({
                    userId: leader.id,
                    groupSlug: group.slug,
                    role: "leader",
                });
                await ctx.utils.giveUserPermissions(leader, ["forms:manage"]);

                const createResponse = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Bøtesjef",
                        permissions: ["forms:manage"],
                        scope: "group",
                    },
                });
                const position = await createResponse.json();

                const assignResponse = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: outsider.id },
                });
                expect(assignResponse.status).toBe(400);
            },
            500_000,
        );

        integrationTest(
            "root title can only be assigned by a root holder",
            async ({ ctx }) => {
                const auMember = await ctx.utils.createTestUser();
                const rootUser = await ctx.utils.createTestUser();
                const target = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values([
                    {
                        userId: target.id,
                        groupSlug: group.slug,
                        role: "member",
                    },
                ]);
                await ctx.utils.giveUserPermissions(auMember, [
                    "roles:create",
                    "roles:assign",
                ]);
                await ctx.utils.giveUserPermissions(rootUser, ["root"]);

                const rootClient = await ctx.utils.clientForUser(rootUser);
                const createResponse = await rootClient.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Websjef",
                        permissions: ["root"],
                        scope: "global",
                    },
                });
                expect(createResponse.status).toBe(201);
                const position = await createResponse.json();

                const auClient = await ctx.utils.clientForUser(auMember);
                const forbidden = await auClient.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: target.id },
                });
                expect(forbidden.status).toBe(403);

                const allowed = await rootClient.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: target.id },
                });
                expect(allowed.status).toBe(200);

                const permissions = await getUserPermissions(ctx, target.id);
                expect(permissions).toContain("root");
            },
            500_000,
        );

        integrationTest(
            "leaving the group removes held positions",
            async ({ ctx }) => {
                const leader = await ctx.utils.createTestUser();
                const member = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);
                const group = await ctx.utils.createTestGroup();

                await ctx.db.insert(schema.groupMembership).values([
                    {
                        userId: leader.id,
                        groupSlug: group.slug,
                        role: "leader",
                    },
                    {
                        userId: member.id,
                        groupSlug: group.slug,
                        role: "member",
                    },
                ]);
                await ctx.utils.giveUserPermissions(leader, ["forms:manage"]);

                const createResponse = await client.api.groups[
                    ":groupSlug"
                ].positions.$post({
                    param: { groupSlug: group.slug },
                    json: {
                        name: "Bøtesjef",
                        permissions: ["forms:manage"],
                        scope: "group",
                    },
                });
                const position = await createResponse.json();

                await client.api.groups[":groupSlug"].positions[
                    ":positionId"
                ].holders.$post({
                    param: { groupSlug: group.slug, positionId: position.id },
                    json: { userId: member.id },
                });

                await removeUserFromGroup(ctx, member.id, group.slug);

                const holders = await ctx.db
                    .select()
                    .from(schema.groupPositionHolder)
                    .where(eq(schema.groupPositionHolder.userId, member.id));
                expect(holders).toHaveLength(0);
            },
            500_000,
        );
    });

    describe("Styret is managed by hand", () => {
        const BOARD = { slug: "styret", name: "Styret", type: "board" };

        integrationTest(
            "becoming a subgroup leader does not seat anyone in Styret",
            async ({ ctx }) => {
                await ctx.utils.createTestGroup(BOARD);
                const subgroup = await ctx.utils.createTestGroup({
                    type: "subgroup",
                    name: "Testgruppen",
                });
                const leader = await ctx.utils.createTestUser();
                const successor = await ctx.utils.createTestUser();
                const client = await ctx.utils.clientForUser(leader);

                await addUserToGroup(ctx, leader.id, subgroup.slug, "leader");
                await addUserToGroup(
                    ctx,
                    successor.id,
                    subgroup.slug,
                    "member",
                );
                await addUserToGroup(ctx, leader.id, "styret", "member");

                const response = await client.api.groups[":groupSlug"].members[
                    ":userId"
                ].$patch({
                    param: { groupSlug: subgroup.slug, userId: successor.id },
                    json: { role: "leader" },
                });
                expect(response.status).toBe(200);

                const hsMembers = await ctx.db.query.groupMembership.findMany({
                    where: { groupSlug: "styret" },
                });
                expect(
                    hsMembers.map((m) => ({ userId: m.userId, role: m.role })),
                ).toEqual([{ userId: leader.id, role: "member" }]);

                const positions = await ctx.db
                    .select()
                    .from(schema.groupPosition)
                    .where(eq(schema.groupPosition.groupSlug, "styret"));
                expect(positions).toHaveLength(0);
            },
            500_000,
        );

        integrationTest(
            "a subgroup's leader role and a Styret verv are separate grants",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(admin, ["root"]);
                const client = await ctx.utils.clientForUser(admin);
                await ctx.utils.createTestGroup(BOARD);
                const webba = await ctx.utils.createTestGroup({
                    type: "subgroup",
                    name: "Webba",
                });
                const [boardMember] = await ctx.db
                    .insert(schema.groupPosition)
                    .values({
                        groupSlug: "styret",
                        name: "Websjef",
                        permissions: [],
                        scope: "global",
                    })
                    .returning();

                const leaderWrite = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$patch({
                    param: { groupSlug: webba.slug },
                    json: {
                        permissions: [],
                        globalPermissions: ["root"],
                        title: "Websjef",
                    },
                });
                expect(leaderWrite.status).toBe(200);

                const vervWrite = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].$patch({
                    param: { groupSlug: "styret", positionId: boardMember!.id },
                    json: { name: "Mediesjef", permissions: [] },
                });
                expect(vervWrite.status).toBe(200);

                const group = await ctx.db.query.group.findFirst({
                    where: { slug: webba.slug },
                });
                expect(group?.leaderGlobalPermissions).toEqual(["root"]);
                expect(group?.leaderTitle).toBe("Websjef");

                const verv = await ctx.db.query.groupPosition.findFirst({
                    where: { id: boardMember!.id },
                });
                expect(verv?.permissions).toEqual([]);
                expect(verv?.name).toBe("Mediesjef");

                const leaderRead = await client.api.groups[":groupSlug"][
                    "leader-permissions"
                ].$get({ param: { groupSlug: webba.slug } });
                const leaderJson = await leaderRead.json();
                expect(leaderJson.globalPermissions).toEqual(["root"]);

                const leader = await ctx.utils.createTestUser();
                await addUserToGroup(ctx, leader.id, "styret", "member");
                await addUserToGroup(ctx, leader.id, webba.slug, "leader");
                await ctx.db.insert(schema.groupPositionHolder).values({
                    positionId: boardMember!.id,
                    userId: leader.id,
                });
                expect(await getUserPermissions(ctx, leader.id)).toContain(
                    "root",
                );

                await updateGroupMemberRole(
                    ctx,
                    leader.id,
                    webba.slug,
                    "member",
                );
                expect(await getUserPermissions(ctx, leader.id)).not.toContain(
                    "root",
                );
            },
            500_000,
        );

        integrationTest(
            "a verv in Styret is assigned and unassigned by hand",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(admin, ["root"]);
                const client = await ctx.utils.clientForUser(admin);
                await ctx.utils.createTestGroup(BOARD);
                const [boardMember] = await ctx.db
                    .insert(schema.groupPosition)
                    .values({
                        groupSlug: "styret",
                        name: "Websjef",
                        scope: "global",
                    })
                    .returning();
                const holder = await ctx.utils.createTestUser();
                await addUserToGroup(ctx, holder.id, "styret", "member");

                const assign = await client.api.groups[":groupSlug"].positions[
                    ":positionId"
                ].holders.$post({
                    param: { groupSlug: "styret", positionId: boardMember!.id },
                    json: { userId: holder.id },
                });
                expect(assign.status).toBe(200);

                const unassign = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders[":userId"].$delete({
                    param: {
                        groupSlug: "styret",
                        positionId: boardMember!.id,
                        userId: holder.id,
                    },
                });
                expect(unassign.status).toBe(200);

                const holders = await ctx.db
                    .select()
                    .from(schema.groupPositionHolder)
                    .where(
                        eq(
                            schema.groupPositionHolder.positionId,
                            boardMember!.id,
                        ),
                    );
                expect(holders).toHaveLength(0);
            },
            500_000,
        );

        integrationTest(
            "nothing takes a board seat away automatically",
            async ({ ctx }) => {
                const admin = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(admin, ["root"]);
                const client = await ctx.utils.clientForUser(admin);
                await ctx.utils.createTestGroup(BOARD);
                const subgroup = await ctx.utils.createTestGroup({
                    type: "subgroup",
                    name: "Undergruppen",
                });
                const leader = await ctx.utils.createTestUser();
                const boardMember = await ctx.utils.createTestUser();
                const viceLeader = await ctx.utils.createTestUser();

                for (const user of [leader, boardMember, viceLeader]) {
                    await addUserToGroup(ctx, user.id, "styret", "member");
                }
                await addUserToGroup(ctx, leader.id, subgroup.slug, "leader");

                const [treasurer, vp] = await ctx.db
                    .insert(schema.groupPosition)
                    .values([
                        { groupSlug: "styret", name: "Økonomiansvarlig" },
                        { groupSlug: "styret", name: "Visepresident" },
                    ])
                    .returning();
                await ctx.db.insert(schema.groupPositionHolder).values([
                    { positionId: treasurer!.id, userId: boardMember.id },
                    { positionId: vp!.id, userId: viceLeader.id },
                ]);

                await updateGroupMemberRole(
                    ctx,
                    leader.id,
                    subgroup.slug,
                    "member",
                );

                const unassign = await client.api.groups[
                    ":groupSlug"
                ].positions[":positionId"].holders[":userId"].$delete({
                    param: {
                        groupSlug: "styret",
                        positionId: treasurer!.id,
                        userId: boardMember.id,
                    },
                });
                expect(unassign.status).toBe(200);

                const deleted = await client.api.groups[":groupSlug"].positions[
                    ":positionId"
                ].$delete({
                    param: { groupSlug: "styret", positionId: vp!.id },
                });
                expect(deleted.status).toBe(200);

                const hsMembers = await ctx.db.query.groupMembership.findMany({
                    where: { groupSlug: "styret" },
                });
                expect(hsMembers.map((m) => m.userId).sort()).toEqual(
                    [leader.id, boardMember.id, viceLeader.id].sort(),
                );
            },
            500_000,
        );
    });

    describe("leader permissions follow leadership", () => {
        integrationTest(
            "promoting and demoting moves the group's leaderPermissions",
            async ({ ctx }) => {
                const user = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();

                await ctx.db
                    .update(schema.group)
                    .set({ leaderPermissions: ["events:payments:refund"] })
                    .where(eq(schema.group.slug, group.slug));

                await ctx.db.insert(schema.groupMembership).values({
                    userId: user.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const scoped = `events:payments:refund@group:${group.slug}`;

                expect(await getUserPermissions(ctx, user.id)).not.toContain(
                    scoped,
                );

                await updateGroupMemberRole(ctx, user.id, group.slug, "leader");
                expect(await getUserPermissions(ctx, user.id)).toContain(
                    scoped,
                );

                await updateGroupMemberRole(ctx, user.id, group.slug, "member");
                expect(await getUserPermissions(ctx, user.id)).not.toContain(
                    scoped,
                );
            },
            500_000,
        );

        integrationTest(
            "memberPermissions reach every member, scoped to the group",
            async ({ ctx }) => {
                const user = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup();
                const other = await ctx.utils.createTestGroup({
                    slug: `member-perms-other-${crypto.randomUUID()}`,
                });

                await ctx.db
                    .update(schema.group)
                    .set({
                        memberPermissions: ["events:create"],
                        memberGlobalPermissions: ["news:view"],
                    })
                    .where(eq(schema.group.slug, group.slug));

                await ctx.db.insert(schema.groupMembership).values({
                    userId: user.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const permissions = await getUserPermissions(ctx, user.id);
                expect(permissions).toContain(
                    `events:create@group:${group.slug}`,
                );
                expect(permissions).not.toContain(
                    `events:create@group:${other.slug}`,
                );
                expect(permissions).not.toContain("events:create");
                expect(permissions).toContain("news:view");
            },
            500_000,
        );
    });

    describe("baseline role sync", () => {
        integrationTest(
            "active student gets member, only study-programme history earns alumni, stranger gets nothing",
            async ({ ctx }) => {
                const memberRole = await createTestingRole(ctx, {
                    name: "member",
                    permissions: ["events:view"],
                    description: "baseline member",
                    position: 2,
                });
                await createTestingRole(ctx, {
                    name: "alumni",
                    permissions: ["events:view"],
                    description: "baseline alumni",
                    position: 1,
                });

                const student = await ctx.utils.createTestUser();
                const alumnus = await ctx.utils.createTestUser();
                const stranger = await ctx.utils.createTestUser();

                const [program] = await ctx.db
                    .insert(schema.studyProgram)
                    .values({
                        slug: "baseline-roles-program",
                        feideCode: "BIDATA",
                        displayName: "Dataingeniør",
                        type: "bachelor",
                    })
                    .returning();
                if (!program) throw new Error("Could not seed study programme");

                await ctx.db.insert(schema.studyProgramMembership).values({
                    userId: alumnus.id,
                    studyProgramId: program.id,
                    startYear: 2019,
                    startYearSource: "feide",
                    feideActive: false,
                });

                await ctx.db.transaction(async (tx) => {
                    await syncBaselineRoles(tx, student.id, true);
                    await syncBaselineRoles(
                        tx,
                        alumnus.id,
                        false,
                        [],
                        new Date("2026-10-01T09:00:00Z"),
                    );
                    await syncBaselineRoles(tx, stranger.id, false);
                });

                expect(await getUserRoles(ctx, student.id)).toContain("member");
                expect(await getUserRoles(ctx, alumnus.id)).toContain("alumni");
                const strangerRoles = await getUserRoles(ctx, stranger.id);
                expect(strangerRoles).not.toContain("member");
                expect(strangerRoles).not.toContain("alumni");

                const group = await ctx.utils.createTestGroup();
                await ctx.db.insert(schema.groupMembership).values({
                    userId: student.id,
                    groupSlug: group.slug,
                    role: "member",
                });
                await ctx.db.transaction(async (tx) => {
                    await syncBaselineRoles(tx, student.id, false);
                });
                expect(await getUserRoles(ctx, student.id)).toContain("member");

                await ctx.db.insert(schema.studyProgramMembership).values({
                    userId: student.id,
                    studyProgramId: program.id,
                    startYear: 2021,
                    startYearSource: "feide",
                    feideActive: false,
                });
                await ctx.db.transaction(async (tx) => {
                    await syncBaselineRoles(
                        tx,
                        student.id,
                        false,
                        [],
                        new Date("2026-10-01T09:00:00Z"),
                    );
                });
                const graduated = await getUserRoles(ctx, student.id);
                expect(graduated).not.toContain("member");
                expect(graduated).toContain("alumni");

                expect(memberRole.name).toBe("member");
            },
            500_000,
        );
    });

    describe("fines member visibility", () => {
        integrationTest(
            "group member without permissions can list group fines, outsider cannot",
            async ({ ctx }) => {
                const member = await ctx.utils.createTestUser();
                const outsider = await ctx.utils.createTestUser();
                const group = await ctx.utils.createTestGroup({
                    finesActivated: true,
                });

                await ctx.db.insert(schema.groupMembership).values({
                    userId: member.id,
                    groupSlug: group.slug,
                    role: "member",
                });

                const memberClient = await ctx.utils.clientForUser(member);
                const memberResponse = await memberClient.api.groups[
                    ":groupSlug"
                ].fines.$get({
                    param: { groupSlug: group.slug },
                    query: {},
                });
                expect(memberResponse.status).toBe(200);

                const outsiderClient = await ctx.utils.clientForUser(outsider);
                const outsiderResponse = await outsiderClient.api.groups[
                    ":groupSlug"
                ].fines.$get({
                    param: { groupSlug: group.slug },
                    query: {},
                });
                expect(outsiderResponse.status).toBe(403);
            },
            500_000,
        );
    });
});
