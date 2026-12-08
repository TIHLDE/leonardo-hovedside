import z from "zod";
import { Schema } from "~/lib/openapi";

export const reportSchema = Schema(
    "WhistleblowingReport",
    z.object({
        message: z.string().trim().min(10).max(5000).meta({
            description: "What happened. Sent on by e-mail and never stored",
        }),
        contact: z
            .string()
            .trim()
            .max(320)
            .optional()
            .transform((value) => value || undefined)
            .meta({
                description:
                    "E-mail or phone number, only if the sender wants an answer",
            }),
    }),
);

export const reportResponseSchema = Schema(
    "WhistleblowingReportResponse",
    z.object({ message: z.string() }),
);
