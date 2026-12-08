import { assignUserRole, removeUserRole } from "@leonardo/auth/roles";
import { schema } from "@leonardo/db";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { assertCanActOnUser } from "~/lib/user/rank";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    BASELINE_ROLES,
    updateUserBaselineRoleInputSchema,
    updateUserBaselineRoleResponseSchema,
} from "../schema";

export const updateUserBaselineRoleRoute = route().patch(
    "/:id/baseline-role",
    describeRoute({
        tags: ["users"],
        summary: "Set a member's baseline role",
        operationId: "updateUserBaselineRole",
        description:
            "Moves the account between 'member' and 'alumni'. Only 'member' may register for events; alumni keep every other kind of access. Setting one removes the other. Requires 'users:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateUserBaselineRoleResponseSchema,
            description: "Baseline role updated",
        })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires users:manage" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:manage" }),
    validator("json", updateUserBaselineRoleInputSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.req.param("id");
        const { role } = c.req.valid("json");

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
            const txCtx = { ...ctx, db: tx };
            await assignUserRole(txCtx, userId, role);
            for (const other of BASELINE_ROLES) {
                if (other !== role) {
                    await removeUserRole(txCtx, userId, other);
                }
            }
        });

        return c.json(
            {
                message:
                    role === "alumni"
                        ? "Member moved to alumni"
                        : "Member moved to member",
                role,
            },
            200,
        );
    },
);
