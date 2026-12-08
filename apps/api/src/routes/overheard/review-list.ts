import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import type z from "zod";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "~/middleware/pagination";
import {
    overheardReviewFilterSchema,
    overheardReviewListResponseSchema,
} from "./schema";
import { serializeReviewItem } from "./serialize";

export const reviewListRoute = route().get(
    "/review",
    describeRoute({
        tags: ["overheard"],
        summary: "List quotes for review",
        operationId: "listOverheardForReview",
        description:
            "Quotes by status, oldest submission first, so the board can work through the queue. Requires 'overheard:view' or 'overheard:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: overheardReviewListResponseSchema,
            description: "OK",
        })
        .forbidden({ description: "Insufficient permissions" })
        .build(),
    requireAuth,
    requireAccess({ permission: ["overheard:view", "overheard:manage"] }),
    validator("query", overheardReviewFilterSchema),
    async (c) => {
        const { db } = c.get("ctx");
        const { page, pageSize, status } = c.req.valid("query");

        const totalCount = await db.$count(
            schema.overheardQuote,
            eq(schema.overheardQuote.status, status),
        );
        const totalPages = getTotalPages(totalCount, pageSize);

        const quotes = await db.query.overheardQuote.findMany({
            where: { status },
            orderBy: { createdAt: "asc" },
            limit: pageSize,
            offset: getPageOffset(page, pageSize),
        });

        return c.json({
            totalCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            items: quotes.map(serializeReviewItem),
        } satisfies z.infer<typeof overheardReviewListResponseSchema>);
    },
);
