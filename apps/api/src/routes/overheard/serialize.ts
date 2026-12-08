import type { OverheardQuote } from "@leonardo/db/schema";
import type z from "zod";
import type { overheardReviewItemSchema } from "./schema";

export function serializeReviewItem(
    quote: OverheardQuote,
): z.infer<typeof overheardReviewItemSchema> {
    return {
        id: quote.id,
        text: quote.text,
        saidBy: quote.saidBy,
        status: quote.status,
        createdAt: quote.createdAt.toISOString(),
        reviewedAt: quote.reviewedAt?.toISOString() ?? null,
    };
}
