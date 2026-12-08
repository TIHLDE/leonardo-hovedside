import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { userPermission } from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";
import { GLOBAL_SCOPE } from "../permission-parser";

type DbCtx = { db: NodePgDatabase<DbRelations> };

export async function grantUserPermission(
    ctx: DbCtx,
    grantedByUserId: string,
    targetUserId: string,
    permission: string,
    scope?: string,
): Promise<void> {
    const db = ctx.db;
    await db
        .insert(userPermission)
        .values({
            userId: targetUserId,
            permission,
            scope: scope ?? GLOBAL_SCOPE,
            grantedBy: grantedByUserId,
        })
        .onConflictDoNothing();
}

export async function revokeUserPermission(
    ctx: DbCtx,
    targetUserId: string,
    permission: string,
    scope?: string,
): Promise<void> {
    const db = ctx.db;
    await db
        .delete(userPermission)
        .where(
            and(
                eq(userPermission.userId, targetUserId),
                eq(userPermission.permission, permission),
                eq(userPermission.scope, scope ?? GLOBAL_SCOPE),
            ),
        );
}
