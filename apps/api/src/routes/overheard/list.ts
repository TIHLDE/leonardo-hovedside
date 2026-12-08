import { schema } from "@leonardo/db";
import { and, eq, isNotNull } from "drizzle-orm";
import { validator } from "hono-openapi";
import type z from "zod";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import {
    getNextPage,
    getPageOffset,
    getTotalPages,
    PaginationSchema,
} from "~/middleware/pagination";
import { overheardListResponseSchema } from "./schema";

export const listRoute = route().get(
    "/",
    describeRoute({
        tags: ["overheard"],
        summary: "List approved quotes",
        operationId: "listOverheard",
        description:
            "Public endpoint for the Overhørt page. Returns only quotes the board has approved, newest approval first.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: overheardListResponseSchema,
            description: "OK",
        })
        .build(),
    validator("query", PaginationSchema),
    async (c) => {
        const { db } = c.get("ctx");
        const { page, pageSize } = c.req.valid("query");

        const approved = and(
            eq(schema.overheardQuote.status, "approved"),
            isNotNull(schema.overheardQuote.reviewedAt),
        );
        const totalCount = await db.$count(schema.overheardQuote, approved);
        const totalPages = getTotalPages(totalCount, pageSize);

        const quotes = await db.query.overheardQuote.findMany({
            where: { status: "approved", reviewedAt: { isNotNull: true } },
            orderBy: { reviewedAt: "desc" },
            limit: pageSize,
            offset: getPageOffset(page, pageSize),
        });

        return c.json({
            totalCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            items: quotes.map((quote) => ({
                id: quote.id,
                text: quote.text,
                saidBy: quote.saidBy,
                approvedAt: (quote.reviewedAt ?? quote.updatedAt).toISOString(),
            })),
        } satisfies z.infer<typeof overheardListResponseSchema>);
    },
);
