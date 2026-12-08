import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { assertCanActOnUser } from "~/lib/user/rank";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";

export const deleteUserRoute = route().delete(
    "/:id",
    describeRoute({
        tags: ["users"],
        summary: "Delete a member permanently",
        operationId: "deleteUser",
        description:
            "Irreversibly deletes the account along with its registrations, payments, fines, memberships and history. Prefer 'PATCH /user/{id}/status' to deactivate instead. Requires 'users:delete'.",
    })
        .response({
            statusCode: 204,
            description: "User deleted",
        })
        .badRequest({ description: "Cannot delete your own account" })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires users:delete" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:delete" }),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.req.param("id");

        if (userId === c.get("user").id) {
            throw new HTTPException(400, {
                message: "You cannot delete your own account",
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
                .update(schema.group)
                .set({ finesAdminId: null })
                .where(eq(schema.group.finesAdminId, userId));

            await tx.delete(schema.user).where(eq(schema.user.id, userId));
        });

        return c.body(null, 204);
    },
);
