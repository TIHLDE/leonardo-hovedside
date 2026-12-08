import { eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { role } from "@leonardo/db/schema";
import type { DbRelations } from "@leonardo/db";

type DbCtx = { db: NodePgDatabase<DbRelations> };

export async function getRoleByName(ctx: DbCtx, roleName: string) {
    const db = ctx.db;
    const [r] = await db.select().from(role).where(eq(role.name, roleName));
    return r ?? null;
}

export async function getRoleById(ctx: DbCtx, roleId: number) {
    const db = ctx.db;
    const [r] = await db.select().from(role).where(eq(role.id, roleId));
    return r ?? null;
}

export async function getAllRoles(ctx: DbCtx) {
    const db = ctx.db;
    return await db
        .select()
        .from(role)
        .orderBy(sql`${role.position} DESC`);
}
