import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { isValidUUID } from "~/lib/validation/uuid";
import type { OwnershipChecker } from "~/middleware/access";
import type { AppContext } from "../ctx";

export const isGroupLeader: OwnershipChecker = async (
    ctx: AppContext,
    groupSlug: string,
    userId: string,
): Promise<boolean> => {
    const membership = await ctx.db.query.groupMembership.findFirst({
        where: { groupSlug, userId, role: "leader" },
    });

    return !!membership;
};

export const isGroupMember = async (
    ctx: AppContext,
    groupSlug: string,
    userId: string,
): Promise<boolean> => {
    const membership = await ctx.db.query.groupMembership.findFirst({
        where: { groupSlug, userId },
    });

    return !!membership;
};

export const isFinesAdmin = async (
    ctx: AppContext,
    groupSlug: string,
    userId: string,
): Promise<boolean> => {
    const group = await ctx.db
        .select()
        .from(schema.group)
        .where(eq(schema.group.slug, groupSlug))
        .limit(1)
        .then((res) => res[0]);

    return group?.finesAdminId === userId;
};

export const isFineCreator: OwnershipChecker = async (
    ctx: AppContext,
    fineId: string,
    userId: string,
): Promise<boolean> => {
    if (!isValidUUID(fineId)) {
        return false;
    }

    const fine = await ctx.db
        .select()
        .from(schema.fine)
        .where(eq(schema.fine.id, fineId))
        .limit(1)
        .then((res) => res[0]);

    return fine?.createdByUserId === userId;
};

export const isFineRecipient = async (
    ctx: AppContext,
    fineId: string,
    userId: string,
): Promise<boolean> => {
    if (!isValidUUID(fineId)) {
        return false;
    }

    const fine = await ctx.db
        .select()
        .from(schema.fine)
        .where(eq(schema.fine.id, fineId))
        .limit(1)
        .then((res) => res[0]);

    return fine?.userId === userId;
};
