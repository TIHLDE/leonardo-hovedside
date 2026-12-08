import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    updateUserEmailInputSchema,
    updateUserEmailResponseSchema,
} from "../schema";

export const updateUserEmailRoute = route().patch(
    "/:id/email",
    describeRoute({
        tags: ["admin"],
        summary: "Change a member's e-mail address",
        operationId: "updateUserEmail",
        description:
            "Replaces the address the member signs in with and receives mail at. The new address is treated as verified. Requires 'root'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateUserEmailResponseSchema,
            description: "E-mail updated",
        })
        .response({
            statusCode: 409,
            description: "Another account already uses this address",
        })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires root" })
        .build(),
    requireAuth,
    requireAccess({ permission: "root" }),
    validator("json", updateUserEmailInputSchema),
    async (c) => {
        const { db, auth } = c.get("ctx");
        const userId = c.req.param("id");
        const { email } = c.req.valid("json");

        const user = await db.query.user.findFirst({
            where: { id: userId },
            columns: { id: true },
        });

        if (!user) {
            throw new HTTPException(404, {
                message: `User "${userId}" not found`,
            });
        }

        const taken = await db.query.user.findFirst({
            where: { email, id: { ne: userId } },
            columns: { id: true },
        });

        if (taken) {
            throw new HTTPException(409, {
                message: "En annen bruker har allerede denne e-postadressen",
            });
        }

        const authContext = await auth.$context;
        await authContext.internalAdapter.updateUser(userId, {
            email,
            emailVerified: true,
        });

        return c.json({ message: "E-mail updated", email }, 200);
    },
);
