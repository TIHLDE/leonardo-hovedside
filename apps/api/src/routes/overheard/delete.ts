import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    deleteOverheardResponseSchema,
    overheardIdParamSchema,
} from "./schema";

export const deleteRoute = route().delete(
    "/:id",
    describeRoute({
        tags: ["overheard"],
        summary: "Delete a quote",
        operationId: "deleteOverheard",
        description:
            "Removes a quote for good, whatever its status. Requires 'overheard:delete' or 'overheard:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: deleteOverheardResponseSchema,
            description: "Quote deleted",
        })
        .forbidden({ description: "Insufficient permissions" })
        .notFound({ description: "Quote not found" })
        .build(),
    requireAuth,
    requireAccess({ permission: ["overheard:delete", "overheard:manage"] }),
    validator("param", overheardIdParamSchema),
    async (c) => {
        const { db } = c.get("ctx");
        const { id } = c.req.valid("param");

        const [deleted] = await db
            .delete(schema.overheardQuote)
            .where(eq(schema.overheardQuote.id, id))
            .returning({ id: schema.overheardQuote.id });

        if (!deleted) {
            throw new HTTPException(404, { message: "Quote not found" });
        }

        return c.json({ message: "Quote deleted" }, 200);
    },
);
