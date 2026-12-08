import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { assertCanActOnUser } from "~/lib/user/rank";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    updateUserStatusInputSchema,
    updateUserStatusResponseSchema,
} from "../schema";

export const updateUserStatusRoute = route().patch(
    "/:id/status",
    describeRoute({
        tags: ["users"],
        summary: "Activate or deactivate a member",
        operationId: "updateUserStatus",
        description:
            "Deactivating blocks sign-in and ends the member's sessions; the account and its history are kept. Requires 'users:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateUserStatusResponseSchema,
            description: "Status updated",
        })
        .badRequest({ description: "Cannot deactivate your own account" })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires users:manage" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:manage" }),
    validator("json", updateUserStatusInputSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.req.param("id");
        const { isActive, reason } = c.req.valid("json");

        if (!isActive && userId === c.get("user").id) {
            throw new HTTPException(400, {
                message: "You cannot deactivate your own account",
            });
        }

        const user = await db.query.user.findFirst({
            where: { id: userId },
            columns: { id: true },
        });

        if (!user) {
            throw new HTTPException(404, {
                message: `User "${userId}" not found`,
            });
        }

        await assertCanActOnUser(ctx, c.get("user").id, userId);

        await db.transaction(async (tx) => {
            await tx
                .update(schema.user)
                .set({
                    banned: !isActive,
                    banReason: isActive ? null : (reason ?? null),
                    banExpires: null,
                    updatedAt: new Date(),
                })
                .where(eq(schema.user.id, userId));

            if (!isActive) {
                await tx
                    .delete(schema.session)
                    .where(eq(schema.session.userId, userId));
            }
        });

        return c.json(
            {
                message: isActive ? "Account activated" : "Account deactivated",
                isActive,
            },
            200,
        );
    },
);
