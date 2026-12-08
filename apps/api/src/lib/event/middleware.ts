import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";

export const isEventOwner = async (
    ctx: AppContext,
    eventId: string,
    userId: string,
): Promise<boolean> => {
    const event = await ctx.db
        .select()
        .from(schema.event)
        .where(eq(schema.event.id, eventId))
        .limit(1)
        .then((res) => res[0]);

    if (!event || event.createdByUserId !== userId) {
        return false;
    }

    if (!event.organizerGroupSlug) {
        return true;
    }

    const membership = await ctx.db
        .select()
        .from(schema.groupMembership)
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                eq(schema.groupMembership.groupSlug, event.organizerGroupSlug),
            ),
        )
        .limit(1)
        .then((res) => res[0]);

    return !!membership;
};
