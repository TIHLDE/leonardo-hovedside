import { assignUserRole, removeUserRole } from "@leonardo/auth/roles";
import { env } from "@leonardo/core/env";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    BASELINE_ROLES,
    approveUserInputSchema,
    approveUserResponseSchema,
} from "./schema";

export const approveUserRoute = route().post(
    "/:id/approve",
    describeRoute({
        tags: ["users"],
        summary: "Approve a self-registered account",
        operationId: "approveUser",
        description:
            "Grants a baseline role to an account that signed itself up on the website and is waiting for approval, and tells the person by e-mail. Defaults to 'member'; pass 'alumni' for a former member, who then keeps every kind of access except registering for events. Requires 'users:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: approveUserResponseSchema,
            description: "Account approved",
        })
        .badRequest({
            description: "The account is not waiting for approval",
        })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires users:manage" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:manage" }),
    validator("json", approveUserInputSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const logger = c.get("logger");
        const userId = c.req.param("id");
        const approver = c.get("user");
        const role = c.req.valid("json").role ?? "member";

        const user = await db.query.user.findFirst({
            where: { id: userId },
            columns: {
                id: true,
                name: true,
                email: true,
                approvalStatus: true,
            },
        });

        if (!user) {
            throw new HTTPException(404, {
                message: `User "${userId}" not found`,
            });
        }

        if (user.approvalStatus !== "pending") {
            throw new HTTPException(400, {
                message:
                    user.approvalStatus === "approved"
                        ? "Denne brukeren er allerede godkjent"
                        : "Denne brukeren venter ikke på godkjenning",
            });
        }

        await db.transaction(async (tx) => {
            const txCtx = { ...ctx, db: tx };
            await assignUserRole(txCtx, userId, role);
            for (const other of BASELINE_ROLES) {
                if (other !== role) {
                    await removeUserRole(txCtx, userId, other);
                }
            }
            await tx
                .update(schema.user)
                .set({
                    approvalStatus: "approved",
                    approvedAt: new Date(),
                    approvedBy: approver.id,
                    updatedAt: new Date(),
                })
                .where(eq(schema.user.id, userId));
        });

        try {
            await ctx.email.sendEmailTemplate(
                {
                    from: env.MAIL_FROM,
                    to: user.email,
                    subject: "Brukeren din i Leonardo er godkjent",
                },
                "AccountApprovedEmail",
                {
                    name: user.name,
                    loginUrl: `${env.WEBSITE_URL}/login`,
                    logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                },
            );
        } catch (error) {
            logger.error(
                { err: error, userId },
                "Failed to queue account approval email",
            );
        }

        return c.json(
            {
                message: "Account approved",
                approvalStatus: "approved" as const,
                role,
            },
            200,
        );
    },
);
