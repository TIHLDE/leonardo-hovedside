import {
    PERMISSIONS_SET,
    getUserPermissions,
    hasPermission,
    hasScopedPermission,
} from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";
import { isGroupLeader } from "./index";

export function knownPermissions(permissions: string[] | null): string[] {
    return (permissions ?? []).filter((p) =>
        (PERMISSIONS_SET as ReadonlySet<string>).has(p),
    );
}

export async function getPosition(ctx: AppContext, positionId: string) {
    const [position] = await ctx.db
        .select()
        .from(schema.groupPosition)
        .where(eq(schema.groupPosition.id, positionId))
        .limit(1);
    return position ?? null;
}

export async function canManagePositions(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
    scope: "group" | "global",
): Promise<boolean> {
    if (scope === "global") {
        return await hasPermission(ctx, userId, ["root", "roles:create"]);
    }

    if (
        await hasScopedPermission(
            ctx,
            userId,
            ["root", "groups:manage", "roles:create"],
            `group:${groupSlug}`,
        )
    ) {
        return true;
    }

    return await isGroupLeader(ctx, userId, groupSlug);
}

export async function canManageLeaderPermissions(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<boolean> {
    return await hasScopedPermission(
        ctx,
        userId,
        ["root", "groups:manage", "roles:create"],
        `group:${groupSlug}`,
    );
}

export async function canGrantPositionPermissions(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
    permissions: string[],
    scope: "group" | "global",
): Promise<boolean> {
    for (const permission of permissions) {
        const held =
            scope === "global"
                ? await hasPermission(ctx, userId, permission)
                : await hasScopedPermission(
                      ctx,
                      userId,
                      permission,
                      `group:${groupSlug}`,
                  );
        if (!held) return false;
    }
    return true;
}

export async function canGrantGroupMembership(
    ctx: AppContext,
    userId: string,
    group: {
        memberGlobalPermissions: string[] | null;
        leaderGlobalPermissions: string[] | null;
    },
    role: "member" | "leader",
): Promise<boolean> {
    const needed = knownPermissions([
        ...(group.memberGlobalPermissions ?? []),
        ...(role === "leader" ? (group.leaderGlobalPermissions ?? []) : []),
    ]);
    if (needed.length === 0) return true;

    const held = new Set(await getUserPermissions(ctx, userId));
    return held.has("root") || needed.every((p) => held.has(p));
}

export async function canAssignPosition(
    ctx: AppContext,
    userId: string,
    position: {
        groupSlug: string;
        permissions: string[];
        scope: "group" | "global";
        globalPermissions: string[];
    },
): Promise<boolean> {
    if (
        !(await canManagePositions(
            ctx,
            userId,
            position.groupSlug,
            position.scope,
        ))
    ) {
        return false;
    }

    return (
        (await canGrantPositionPermissions(
            ctx,
            userId,
            position.groupSlug,
            position.permissions,
            position.scope,
        )) &&
        (await canGrantPositionPermissions(
            ctx,
            userId,
            position.groupSlug,
            position.globalPermissions,
            "global",
        ))
    );
}
