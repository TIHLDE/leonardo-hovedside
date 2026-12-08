import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";

export const isFeedbackAuthor = async (
    ctx: AppContext,
    feedbackId: string,
    userId: string,
): Promise<boolean> => {
    const item = await ctx.db
        .select({ authorId: schema.feedback.authorId })
        .from(schema.feedback)
        .where(eq(schema.feedback.id, feedbackId))
        .limit(1)
        .then((res) => res[0]);

    return item?.authorId != null && item.authorId === userId;
};
