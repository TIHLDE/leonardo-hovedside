import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    overheardIdParamSchema,
    overheardReviewItemSchema,
    reviewOverheardSchema,
} from "./schema";
import { serializeReviewItem } from "./serialize";

export const reviewRoute = route().patch(
    "/:id",
    describeRoute({
        tags: ["overheard"],
        summary: "Approve or reject a quote",
        operationId: "reviewOverheard",
        description:
            "Approved quotes are shown on the website; rejected ones are kept out of sight. Requires 'overheard:update' or 'overheard:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: overheardReviewItemSchema,
            description: "Quote reviewed",
        })
        .forbidden({ description: "Insufficient permissions" })
        .notFound({ description: "Quote not found" })
        .build(),
    requireAuth,
    requireAccess({ permission: ["overheard:update", "overheard:manage"] }),
    validator("param", overheardIdParamSchema),
    validator("json", reviewOverheardSchema),
    async (c) => {
        const { db } = c.get("ctx");
        const { id } = c.req.valid("param");
        const { status } = c.req.valid("json");

        const [updated] = await db
            .update(schema.overheardQuote)
            .set({
                status,
                reviewedAt: new Date(),
                reviewedById: c.get("user").id,
            })
            .where(eq(schema.overheardQuote.id, id))
            .returning();

        if (!updated) {
            throw new HTTPException(404, { message: "Quote not found" });
        }

        return c.json(serializeReviewItem(updated), 200);
    },
);
