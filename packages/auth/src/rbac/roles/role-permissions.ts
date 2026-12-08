import { union } from "es-toolkit";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { role } from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";

type DbCtx = { db: NodePgDatabase<DbRelations> };
import { getRoleByName } from "./queries";

export async function assignRolePermissions(
    ctx: DbCtx,
    roleName: string,
    permissionNames: string[],
): Promise<void> {
    const r = await getRoleByName(ctx, roleName);
    if (!r) throw new Error(`Role not found: ${roleName}`);

    if (permissionNames.length === 0) return;

    const existing = r.permissions ?? [];
    const merged = union(existing, permissionNames);

    const db = ctx.db;
    await db.update(role).set({ permissions: merged }).where(eq(role.id, r.id));
}

export async function setRolePermissions(
    ctx: DbCtx,
    roleName: string,
    permissionNames: string[],
): Promise<void> {
    const r = await getRoleByName(ctx, roleName);
    if (!r) throw new Error(`Role not found: ${roleName}`);

    const db = ctx.db;
    await db
        .update(role)
        .set({ permissions: permissionNames })
        .where(eq(role.id, r.id));
}
