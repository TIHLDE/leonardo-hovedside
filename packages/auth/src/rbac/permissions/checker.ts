import { and, eq, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { unionAll } from "drizzle-orm/pg-core";
import {
    group,
    groupMembership,
    groupPosition,
    groupPositionHolder,
    role,
    userPermission,
    userRole,
} from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";
import {
    GLOBAL_SCOPE,
    formatPermission,
    matchesPermission,
    parsePermission,
} from "../permission-parser";
import { isGroupScopablePermission } from "./registry";

type DbCtx = { db: NodePgDatabase<DbRelations> };

function permissionRows(ctx: DbCtx, userId: string) {
    const db = ctx.db;
    const globalScope = sql<string>`cast(${GLOBAL_SCOPE} as text)`;
    const notArchived = isNull(group.archivedAt);

    const fromRoles = db
        .select({
            permissions: role.permissions,
            scope: globalScope.as("scope"),
        })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(eq(userRole.userId, userId));

    const fromDirect = db
        .select({
            permissions: sql<
                string[]
            >`array[${userPermission.permission}]::text[]`.as("permissions"),
            scope: userPermission.scope,
        })
        .from(userPermission)
        .where(eq(userPermission.userId, userId));

    const fromPositions = db
        .select({
            permissions: groupPosition.permissions,
            scope: sql<string>`case
                when ${groupPosition.scope} = 'global' then cast(${GLOBAL_SCOPE} as text)
                else 'group:' || ${groupPosition.groupSlug}
            end`.as("scope"),
        })
        .from(groupPositionHolder)
        .innerJoin(
            groupPosition,
            eq(groupPositionHolder.positionId, groupPosition.id),
        )
        .innerJoin(group, eq(groupPosition.groupSlug, group.slug))
        .where(and(eq(groupPositionHolder.userId, userId), notArchived));

    const fromPositionsGlobal = db
        .select({
            permissions: groupPosition.globalPermissions,
            scope: globalScope.as("scope"),
        })
        .from(groupPositionHolder)
        .innerJoin(
            groupPosition,
            eq(groupPositionHolder.positionId, groupPosition.id),
        )
        .innerJoin(group, eq(groupPosition.groupSlug, group.slug))
        .where(and(eq(groupPositionHolder.userId, userId), notArchived));

    const fromMembership = db
        .select({
            permissions: group.memberPermissions,
            scope: sql<string>`'group:' || ${group.slug}`.as("scope"),
        })
        .from(groupMembership)
        .innerJoin(group, eq(groupMembership.groupSlug, group.slug))
        .where(and(eq(groupMembership.userId, userId), notArchived));

    const fromLeadership = db
        .select({
            permissions: group.leaderPermissions,
            scope: sql<string>`'group:' || ${group.slug}`.as("scope"),
        })
        .from(groupMembership)
        .innerJoin(group, eq(groupMembership.groupSlug, group.slug))
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.role, "leader"),
                notArchived,
            ),
        );

    const fromLeadershipGlobal = db
        .select({
            permissions: group.leaderGlobalPermissions,
            scope: globalScope.as("scope"),
        })
        .from(groupMembership)
        .innerJoin(group, eq(groupMembership.groupSlug, group.slug))
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.role, "leader"),
                notArchived,
            ),
        );

    const fromMembershipGlobal = db
        .select({
            permissions: group.memberGlobalPermissions,
            scope: globalScope.as("scope"),
        })
        .from(groupMembership)
        .innerJoin(group, eq(groupMembership.groupSlug, group.slug))
        .where(and(eq(groupMembership.userId, userId), notArchived));

    return unionAll(
        fromRoles,
        fromDirect,
        fromPositions,
        fromPositionsGlobal,
        fromMembership,
        fromLeadership,
        fromLeadershipGlobal,
        fromMembershipGlobal,
    );
}

export async function getUserPermissions(
    ctx: DbCtx,
    userId: string,
): Promise<string[]> {
    const rows = await permissionRows(ctx, userId);

    return rows.flatMap((row) =>
        (row.permissions ?? [])
            .filter(
                (p) =>
                    !row.scope.startsWith("group:") ||
                    isGroupScopablePermission(p),
            )
            .map((p) => formatPermission(p, row.scope)),
    );
}

export async function getUserPermissionsWithScope(
    ctx: DbCtx,
    userId: string,
): Promise<Array<{ permission: string; scope: string }>> {
    const db = ctx.db;
    const rows = await db
        .select({
            permission: userPermission.permission,
            scope: userPermission.scope,
        })
        .from(userPermission)
        .where(eq(userPermission.userId, userId));

    return rows;
}

function hasRoot(permissions: string[]): boolean {
    return permissions.includes("root");
}

export async function hasPermission(
    ctx: DbCtx,
    userId: string,
    permissionName: string | string[],
): Promise<boolean> {
    const permissionNames = Array.isArray(permissionName)
        ? permissionName
        : [permissionName];

    if (permissionNames.length === 0) return false;

    const permissions = await getUserPermissions(ctx, userId);

    if (hasRoot(permissions)) return true;

    return permissionNames.some((requiredPerm) =>
        permissions.some((p) => {
            const parsed = parsePermission(p);
            return (
                parsed.permission === requiredPerm &&
                parsed.scope === GLOBAL_SCOPE
            );
        }),
    );
}

export async function hasPermissionInAnyGroupScope(
    ctx: DbCtx,
    userId: string,
    permissionName: string | string[],
): Promise<boolean> {
    const permissionNames = Array.isArray(permissionName)
        ? permissionName
        : [permissionName];

    if (permissionNames.length === 0) return false;

    const permissions = await getUserPermissions(ctx, userId);

    if (hasRoot(permissions)) return true;

    return permissionNames.some((requiredPerm) =>
        permissions.some((granted) => {
            const parsed = parsePermission(granted);
            return (
                parsed.permission === requiredPerm &&
                (parsed.scope === GLOBAL_SCOPE ||
                    parsed.scope.startsWith("group:"))
            );
        }),
    );
}

export async function getPermissionGroupScopes(
    ctx: DbCtx,
    userId: string,
    permissionName: string | string[],
): Promise<string[] | "*"> {
    const permissionNames = Array.isArray(permissionName)
        ? permissionName
        : [permissionName];

    if (permissionNames.length === 0) return [];

    const permissions = await getUserPermissions(ctx, userId);

    if (hasRoot(permissions)) return "*";

    const slugs = new Set<string>();

    for (const granted of permissions) {
        const parsed = parsePermission(granted);
        if (!permissionNames.includes(parsed.permission)) continue;
        if (parsed.scope === GLOBAL_SCOPE) return "*";
        if (parsed.scope.startsWith("group:")) {
            slugs.add(parsed.scope.slice("group:".length));
        }
    }

    return [...slugs];
}

export async function hasScopedPermission(
    ctx: DbCtx,
    userId: string,
    permissionName: string | string[],
    requiredScope: string,
): Promise<boolean> {
    const permissionNames = Array.isArray(permissionName)
        ? permissionName
        : [permissionName];

    if (permissionNames.length === 0) return false;

    const permissions = await getUserPermissions(ctx, userId);

    if (hasRoot(permissions)) return true;

    return permissionNames.some((requiredPerm) =>
        permissions.some((grantedPerm) =>
            matchesPermission(grantedPerm, requiredPerm, requiredScope),
        ),
    );
}
