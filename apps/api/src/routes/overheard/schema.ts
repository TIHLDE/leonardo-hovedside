import z from "zod";
import { Schema } from "~/lib/openapi";
import {
    PaginationSchema,
    PagniationResponseSchema,
} from "~/middleware/pagination";

const optionalText = (max: number) =>
    z
        .string()
        .trim()
        .max(max)
        .optional()
        .transform((value) => value || undefined);

export const overheardIdParamSchema = z.object({
    id: z.uuid().meta({ description: "Quote ID" }),
});

export const submitOverheardSchema = Schema(
    "SubmitOverheard",
    z.object({
        text: z
            .string()
            .trim()
            .min(3)
            .max(500)
            .meta({ description: "What was overheard" }),
        saidBy: optionalText(100).meta({
            description:
                "Who said it, as it should be shown under the quote. Optional.",
        }),
    }),
);

export const submitOverheardResponseSchema = Schema(
    "SubmitOverheardResponse",
    z.object({ message: z.string() }),
);

export const overheardQuoteSchema = Schema(
    "OverheardQuote",
    z.object({
        id: z.uuid(),
        text: z.string(),
        saidBy: z.string().nullable(),
        approvedAt: z.iso
            .datetime()
            .meta({ description: "When the board approved the quote" }),
    }),
);

export const overheardListResponseSchema = Schema(
    "OverheardList",
    PagniationResponseSchema.extend({
        items: z.array(overheardQuoteSchema),
    }),
);

export const overheardStatusSchema = z.enum([
    "pending",
    "approved",
    "rejected",
]);

export const overheardReviewItemSchema = Schema(
    "OverheardReviewItem",
    z.object({
        id: z.uuid(),
        text: z.string(),
        saidBy: z.string().nullable(),
        status: overheardStatusSchema,
        createdAt: z.iso.datetime(),
        reviewedAt: z.iso.datetime().nullable(),
    }),
);

export const overheardReviewListResponseSchema = Schema(
    "OverheardReviewList",
    PagniationResponseSchema.extend({
        items: z.array(overheardReviewItemSchema),
    }),
);

export const overheardReviewFilterSchema = PaginationSchema.extend({
    status: overheardStatusSchema.default("pending").meta({
        description: "Which quotes to list. Defaults to those awaiting review.",
    }),
});

export const reviewOverheardSchema = Schema(
    "ReviewOverheard",
    z.object({
        status: z.enum(["approved", "rejected"]),
    }),
);

export const deleteOverheardResponseSchema = Schema(
    "DeleteOverheardResponse",
    z.object({ message: z.string() }),
);
