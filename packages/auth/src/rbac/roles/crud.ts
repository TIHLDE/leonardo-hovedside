import { and, eq, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { DbRelations, DbTransaction } from "@leonardo/db";
import { role } from "@leonardo/db/schema";

type DbCtx = { db: NodePgDatabase<DbRelations> };
import { getUserHighestRolePosition } from "./hierarchy";
import { getRoleById } from "./queries";

async function shiftRolesUp(
    fromPosition: number,
    tx: DbTransaction,
): Promise<void> {
    const rolesToShift = await tx
        .select()
        .from(role)
        .where(sql`${role.position} >= ${fromPosition}`)
        .orderBy(sql`${role.position} DESC`);

    for (const r of rolesToShift) {
        await tx
            .update(role)
            .set({ position: r.position + 1 })
            .where(eq(role.id, r.id));
    }
}

async function shiftRolesDown(
    deletedPosition: number,
    tx: DbTransaction,
): Promise<void> {
    const rolesToShift = await tx
        .select()
        .from(role)
        .where(sql`${role.position} > ${deletedPosition}`)
        .orderBy(role.position);

    for (const r of rolesToShift) {
        await tx
            .update(role)
            .set({ position: r.position - 1 })
            .where(eq(role.id, r.id));
    }
}

async function shiftRolesDownInRange(
    fromPosition: number,
    toPosition: number,
    tx: DbTransaction,
): Promise<void> {
    const rolesToShift = await tx
        .select()
        .from(role)
        .where(
            and(
                sql`${role.position} >= ${fromPosition + 1}`,
                sql`${role.position} < ${toPosition + 1}`,
            ),
        )
        .orderBy(role.position);

    for (const r of rolesToShift) {
        await tx
            .update(role)
            .set({ position: r.position - 1 })
            .where(eq(role.id, r.id));
    }
}

async function shiftRolesUpInRange(
    fromPosition: number,
    toPosition: number,
    tx: DbTransaction,
): Promise<void> {
    const rolesToShift = await tx
        .select()
        .from(role)
        .where(
            and(
                sql`${role.position} >= ${toPosition}`,
                sql`${role.position} < ${fromPosition}`,
            ),
        )
        .orderBy(sql`${role.position} DESC`);

    for (const r of rolesToShift) {
        await tx
            .update(role)
            .set({ position: r.position + 1 })
            .where(eq(role.id, r.id));
    }
}

export async function createRole(
    ctx: DbCtx,
    creatorUserId: string,
    roleData: {
        name: string;
        description?: string;
        permissions?: string[];
    },
): Promise<typeof role.$inferSelect> {
    const creatorPosition = await getUserHighestRolePosition(
        ctx,
        creatorUserId,
    );

    if (creatorPosition === null) {
        throw new Error("User has no roles and cannot create roles");
    }

    const newPosition = creatorPosition;
    const db = ctx.db;

    const result = await db.transaction(async (tx) => {
        await shiftRolesUp(newPosition, tx);

        const [newRole] = await tx
            .insert(role)
            .values({
                name: roleData.name,
                description: roleData.description,
                position: newPosition,
                permissions: roleData.permissions ?? [],
            })
            .returning();

        return newRole;
    });

    if (!result) {
        throw new Error("Failed to create role");
    }

    return result;
}

export async function createTestingRole(
    ctx: DbCtx,
    roleData: {
        name: string;
        description?: string;
        permissions?: string[];
        position: number;
    },
): Promise<typeof role.$inferSelect> {
    const db = ctx.db;
    const [newRole] = await db
        .insert(role)
        .values({
            name: roleData.name,
            description: roleData.description,
            position: roleData.position,
            permissions: roleData.permissions ?? [],
        })
        .returning();

    if (!newRole) {
        throw new Error("Failed to create testing role");
    }

    return newRole;
}

export async function deleteRole(
    ctx: DbCtx,
    userId: string,
    roleId: number,
): Promise<void> {
    const [userPosition, targetRole] = await Promise.all([
        getUserHighestRolePosition(ctx, userId),
        getRoleById(ctx, roleId),
    ]);

    if (userPosition === null) {
        throw new Error("User has no roles");
    }

    if (!targetRole) {
        throw new Error("Role not found");
    }

    if (!(userPosition > targetRole.position)) {
        throw new Error("Cannot delete this role - insufficient hierarchy");
    }

    const db = ctx.db;
    await db.transaction(async (tx) => {
        await tx.delete(role).where(eq(role.id, roleId));
        await shiftRolesDown(targetRole.position, tx);
    });
}

export async function reorderRole(
    ctx: DbCtx,
    userId: string,
    roleId: number,
    newPosition: number,
): Promise<void> {
    const [userPosition, targetRole] = await Promise.all([
        getUserHighestRolePosition(ctx, userId),
        getRoleById(ctx, roleId),
    ]);

    if (userPosition === null) {
        throw new Error("User has no roles");
    }

    if (!targetRole) {
        throw new Error("Role not found");
    }

    if (targetRole.position === userPosition) {
        throw new Error("Cannot modify your highest role");
    }

    if (targetRole.position > userPosition) {
        throw new Error("Cannot manage this role - insufficient hierarchy");
    }

    if (newPosition >= userPosition) {
        throw new Error("Cannot move role to or above your position");
    }

    const oldPosition = targetRole.position;

    if (oldPosition === newPosition) {
        return;
    }

    const db = ctx.db;
    await db.transaction(async (tx) => {
        if (newPosition > oldPosition) {
            await shiftRolesDownInRange(oldPosition, newPosition, tx);
        } else {
            await shiftRolesUpInRange(oldPosition, newPosition, tx);
        }

        await tx
            .update(role)
            .set({ position: newPosition })
            .where(eq(role.id, roleId));
    });
}
