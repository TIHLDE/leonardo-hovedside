import { validator } from "hono-openapi";
import { assertHoldsEveryPermission } from "~/lib/grant";
import { validateApiKeyPermissions } from "~/lib/service/api-key";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import { apiKeySchema, idParamSchema, updateApiKeySchema } from "./schema";

export const updateRoute = route().patch(
    "/:id",
    describeRoute({
        tags: ["api-keys"],
        summary: "Update API key",
        operationId: "updateApiKey",
        description:
            "Update an API key's metadata (name, description, permissions, metadata). Cannot update the key itself - use regenerate for that. Requires 'api-keys:update' permission.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: apiKeySchema,
            description: "API key updated successfully",
        })
        .notFound({ description: "API key not found" })
        .forbidden({
            description:
                "Requires the api-keys permission, and every permission given to the key",
        })
        .build(),
    requireAuth,
    requireAccess({ permission: "api-keys:update" }),
    validator("param", idParamSchema),
    validator("json", updateApiKeySchema),
    async (c) => {
        const body = c.req.valid("json");
        const { apiKey: service } = c.get("service");
        const { id } = c.req.valid("param");

        if (body.permissions) {
            await assertHoldsEveryPermission(
                c.get("ctx"),
                c.get("user").id,
                validateApiKeyPermissions(body.permissions),
            );
        }

        const updatedApiKey = await service.update(id, body);

        return c.json(updatedApiKey);
    },
);
