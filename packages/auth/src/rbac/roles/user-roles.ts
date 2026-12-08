import { and, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { role, userRole } from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";

type DbCtx = { db: NodePgDatabase<DbRelations> };
import { getRoleByName } from "./queries";

export async function getUserRoles(
    ctx: DbCtx,
    userId: string,
): Promise<string[]> {
    const db = ctx.db;
    const rows = await db
        .select({ name: role.name })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(eq(userRole.userId, userId));

    return rows.map((r) => r.name);
}

export async function userHasRole(
    ctx: DbCtx,
    userId: string,
    roleName: string,
): Promise<boolean> {
    const db = ctx.db;
    const rows = await db
        .select({ name: role.name })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(and(eq(userRole.userId, userId), eq(role.name, roleName)))
        .limit(1);
    return rows.length > 0;
}

export async function userHasAnyRole(
    ctx: DbCtx,
    userId: string,
    roleNames: string[],
): Promise<boolean> {
    if (roleNames.length === 0) return false;
    const db = ctx.db;
    const rows = await db
        .select({ name: role.name })
        .from(userRole)
        .innerJoin(role, eq(userRole.roleId, role.id))
        .where(and(eq(userRole.userId, userId), inArray(role.name, roleNames)))
        .limit(1);
    return rows.length > 0;
}

export async function assignUserRole(
    ctx: DbCtx,
    userId: string,
    roleName: string,
): Promise<void> {
    const r = await getRoleByName(ctx, roleName);
    if (!r) throw new Error(`Role not found: ${roleName}`);

    const db = ctx.db;
    await db
        .insert(userRole)
        .values({ userId, roleId: r.id })
        .onConflictDoNothing();
}

export async function removeUserRole(
    ctx: DbCtx,
    userId: string,
    roleName: string,
): Promise<void> {
    const r = await getRoleByName(ctx, roleName);
    if (!r) return;

    const db = ctx.db;
    await db
        .delete(userRole)
        .where(and(eq(userRole.userId, userId), eq(userRole.roleId, r.id)));
}

export async function getRoleUserIds(
    ctx: DbCtx,
    roleName: string,
): Promise<string[]> {
    const r = await getRoleByName(ctx, roleName);
    if (!r) return [];

    const db = ctx.db;
    const rows = await db
        .select({ userId: userRole.userId })
        .from(userRole)
        .where(eq(userRole.roleId, r.id));

    return rows.map((x) => x.userId);
}
