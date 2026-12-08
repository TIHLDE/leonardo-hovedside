import { desc, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { role, userRole } from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";
import { getUserPermissions } from "../permissions/checker";

type DbCtx = { db: NodePgDatabase<DbRelations> };

export async function getUserHighestRolePosition(
    ctx: DbCtx,
    userId: string,
): Promise<number | null> {
    const db = ctx.db;
    const rows = await db
        .select({ position: role.position })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(eq(userRole.userId, userId));

    const ownPosition =
        rows.length === 0 ? null : Math.max(...rows.map((r) => r.position));

    const permissions = await getUserPermissions(ctx, userId);
    if (permissions.includes("root")) {
        const [topRole] = await db
            .select({ position: role.position })
            .from(role)
            .orderBy(desc(role.position))
            .limit(1);
        return Math.max(ownPosition ?? 0, (topRole?.position ?? 0) + 1);
    }

    return ownPosition;
}

export async function userCanManageUser(
    ctx: DbCtx,
    managerId: string,
    targetUserId: string,
): Promise<boolean> {
    const [managerPosition, targetPosition] = await Promise.all([
        getUserHighestRolePosition(ctx, managerId),
        getUserHighestRolePosition(ctx, targetUserId),
    ]);

    if (managerPosition === null || targetPosition === null) return false;

    return managerPosition > targetPosition;
}

export async function userCanActOnUser(
    ctx: DbCtx,
    actorId: string,
    targetUserId: string,
): Promise<boolean> {
    if (actorId === targetUserId) return true;

    const [actorPosition, targetPosition] = await Promise.all([
        getUserHighestRolePosition(ctx, actorId),
        getUserHighestRolePosition(ctx, targetUserId),
    ]);

    if (targetPosition === null) return true;
    if (actorPosition === null) return false;

    return actorPosition >= targetPosition;
}
