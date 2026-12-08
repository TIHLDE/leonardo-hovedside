import { syncDeEldstesRaad } from "@leonardo/auth/de-eldstes-raad";
import { hasPermission, hasScopedPermission } from "@leonardo/auth/rbac";
import { type DbSchema, schema } from "@leonardo/db";
import { type InferSelectModel, and, eq, inArray, ne } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";
import { HTTPAppException } from "~/lib/errors";

const DERIVED_GROUP_TYPES = new Set(["study", "studyyear"]);

export function isDerivedGroupType(type: string): boolean {
    return DERIVED_GROUP_TYPES.has(type.toLowerCase());
}

const PRIVATE_GROUP_TYPES = new Set(["private"]);

export function isPrivateGroupType(type: string): boolean {
    return PRIVATE_GROUP_TYPES.has(type.toLowerCase());
}

type VisibilityGroup = {
    slug: string;
    type: string;
};

export async function canViewGroup(
    ctx: AppContext,
    group: VisibilityGroup,
    userId: string | null | undefined,
): Promise<boolean> {
    if (!isPrivateGroupType(group.type)) return true;
    if (!userId) return false;
    if (await isGroupMember(ctx, userId, group.slug)) return true;

    return hasScopedPermission(
        ctx,
        userId,
        "groups:manage",
        `group:${group.slug}`,
    );
}

export async function assertGroupVisible(
    ctx: AppContext,
    group: VisibilityGroup,
    userId: string | null | undefined,
): Promise<void> {
    if (await canViewGroup(ctx, group, userId)) return;

    throw HTTPAppException.Forbidden(
        "Denne gruppen er privat — bare medlemmene har tilgang.",
    );
}

export async function getGroupMembership(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
) {
    const db = ctx.db;
    const [membership] = await db
        .select()
        .from(schema.groupMembership)
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                eq(schema.groupMembership.groupSlug, groupSlug),
            ),
        )
        .limit(1);

    return membership ?? null;
}

export async function isGroupMember(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<boolean> {
    const membership = await getGroupMembership(ctx, userId, groupSlug);
    return membership !== null;
}

export async function isGroupLeader(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<boolean> {
    const membership = await getGroupMembership(ctx, userId, groupSlug);
    return membership?.role === "leader";
}

export async function getGroup(ctx: AppContext, groupSlug: string) {
    const db = ctx.db;
    const [group] = await db
        .select()
        .from(schema.group)
        .where(eq(schema.group.slug, groupSlug))
        .limit(1);

    return group ?? null;
}

export async function addUserToGroup(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
    role: "member" | "leader" = "member",
): Promise<InferSelectModel<DbSchema["groupMembership"]>> {
    const db = ctx.db;

    const group = await getGroup(ctx, groupSlug);
    if (!group) {
        throw new Error(`Group not found: ${groupSlug}`);
    }

    const [inserted] = await db
        .insert(schema.groupMembership)
        .values({
            userId,
            groupSlug,
            role,
        })
        .onConflictDoNothing()
        .returning();

    const membership =
        inserted ??
        (await db.query.groupMembership.findFirst({
            where: { userId, groupSlug },
        }));

    if (!membership) {
        throw new Error(`Failed to add user ${userId} to group ${groupSlug}`);
    }

    await db
        .delete(schema.groupJoinRequest)
        .where(
            and(
                eq(schema.groupJoinRequest.userId, userId),
                eq(schema.groupJoinRequest.groupSlug, groupSlug),
            ),
        );

    if (membership.role === "leader" && !allowsMultipleLeaders(group.type)) {
        await demoteOtherLeaders(ctx, groupSlug, userId);
    }

    await syncDeEldstesRaad(db, userId);

    return membership;
}

export async function demoteOtherLeaders(
    ctx: AppContext,
    groupSlug: string,
    newLeaderId: string,
): Promise<void> {
    await ctx.db
        .update(schema.groupMembership)
        .set({ role: "member", updatedAt: new Date() })
        .where(
            and(
                eq(schema.groupMembership.groupSlug, groupSlug),
                eq(schema.groupMembership.role, "leader"),
                ne(schema.groupMembership.userId, newLeaderId),
            ),
        );
}

export async function removeUserFromGroup(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<void> {
    const db = ctx.db;

    const group = await getGroup(ctx, groupSlug);
    if (!group) {
        throw new Error(`Group not found: ${groupSlug}`);
    }

    const [removed] = await db
        .delete(schema.groupMembership)
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                eq(schema.groupMembership.groupSlug, groupSlug),
            ),
        )
        .returning();

    if (removed) {
        await db
            .insert(schema.groupMembershipHistory)
            .values({
                userId,
                groupSlug,
                role: removed.role,
                startedAt: removed.createdAt,
            })
            .onConflictDoNothing();
    }

    await removeUserPositionsInGroup(ctx, userId, groupSlug);
}

export async function removeUserPositionsInGroup(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<void> {
    const db = ctx.db;
    await db
        .delete(schema.groupPositionHolder)
        .where(
            and(
                eq(schema.groupPositionHolder.userId, userId),
                inArray(
                    schema.groupPositionHolder.positionId,
                    db
                        .select({ id: schema.groupPosition.id })
                        .from(schema.groupPosition)
                        .where(eq(schema.groupPosition.groupSlug, groupSlug)),
                ),
            ),
        );
}

export async function updateGroupMemberRole(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
    newRole: "member" | "leader",
): Promise<void> {
    const db = ctx.db;

    await db
        .update(schema.groupMembership)
        .set({ role: newRole, updatedAt: new Date() })
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                eq(schema.groupMembership.groupSlug, groupSlug),
            ),
        );

    const group = await getGroup(ctx, groupSlug);

    if (newRole === "leader" && !(group && allowsMultipleLeaders(group.type))) {
        await demoteOtherLeaders(ctx, groupSlug, userId);
    }

    await syncDeEldstesRaad(db, userId);
}

export const BOARD_GROUP_SLUG = "styret";

export const DEFAULT_LEADER_PERMISSIONS = [
    "events:create",
    "events:update",
    "events:delete",
    "events:manage",
    "events:registrations:view",
    "events:registrations:create",
    "events:payments:view",
];

export function allowsMultipleLeaders(type: string): boolean {
    return type.toLowerCase() === "interestgroup";
}

export function acceptsJoinRequests(group: {
    type: string;
    archivedAt: Date | null;
}): boolean {
    return (
        group.type.toLowerCase() === "interestgroup" &&
        group.archivedAt === null
    );
}

export function isArchivableGroup(group: {
    slug: string;
    type: string;
    studyProgramId: number | null;
}): boolean {
    return (
        group.slug !== BOARD_GROUP_SLUG &&
        !isDerivedGroupType(group.type) &&
        group.studyProgramId === null
    );
}

export function allowsNonMemberLeader(group: { slug: string }): boolean {
    return group.slug === BOARD_GROUP_SLUG;
}

export async function canManageGroup(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<boolean> {
    if (await hasPermission(ctx, userId, ["root", "groups:manage"])) {
        return true;
    }

    const [isLeader, hasUpdatePerm] = await Promise.all([
        isGroupLeader(ctx, userId, groupSlug),
        hasPermission(ctx, userId, "groups:update"),
    ]);

    return isLeader && hasUpdatePerm;
}

export async function getUserGroups(
    ctx: AppContext,
    userId: string,
): Promise<Array<{ slug: string; role: "member" | "leader" }>> {
    const db = ctx.db;
    const memberships = await db
        .select({
            slug: schema.groupMembership.groupSlug,
            role: schema.groupMembership.role,
        })
        .from(schema.groupMembership)
        .where(eq(schema.groupMembership.userId, userId));

    return memberships;
}

export async function getGroupMembers(
    ctx: AppContext,
    groupSlug: string,
): Promise<
    Array<{
        userId: string;
        role: "member" | "leader";
        createdAt: Date;
        updatedAt: Date;
    }>
> {
    const db = ctx.db;
    const members = await db
        .select()
        .from(schema.groupMembership)
        .where(eq(schema.groupMembership.groupSlug, groupSlug));

    return members;
}
