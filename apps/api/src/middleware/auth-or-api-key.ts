import type { AuthUser } from "@leonardo/auth";
import { createMiddleware } from "hono/factory";
import { getBearerTokenFromHeader } from "~/lib/auth";
import type { AppContext, AppServices } from "~/lib/ctx";
import { HTTPAppException } from "~/lib/errors";
import { describeMiddleware, describeMiddlewareRoute } from "~/lib/openapi";
import { assertApproved } from "~/middleware/auth";
import type { ApiKey } from "~/lib/service/api-key";

type AuthOrApiKeyVariables = {
    user?: AuthUser;
    apiKey?: ApiKey;
    ctx: AppContext;
    service: AppServices;
};

export const requireAuthOrApiKey = describeMiddleware(
    createMiddleware<{ Variables: AuthOrApiKeyVariables }>(async (c, next) => {
        const ctx = c.get("ctx");
        const { auth } = ctx;
        const token = getBearerTokenFromHeader(c.req.header("Authorization"));

        if (token) {
            const apiKeyService = c.get("service").apiKey;
            const result = await apiKeyService.validate(token);

            if (result.valid && result.apiKey) {
                c.set("apiKey", result.apiKey);
                await next();
                return;
            }
        }

        const session = await auth.api.getSession({
            headers: c.req.raw.headers,
        });
        if (session) {
            assertApproved(session.user as AuthUser);
            c.set("user", session.user as AuthUser);
            await next();
            return;
        }

        throw HTTPAppException.Unauthorized("Authentication required");
    }),
    describeMiddlewareRoute()
        .errorResponses([
            HTTPAppException.Unauthorized(),
            HTTPAppException.Forbidden(
                "Kontoen din venter på godkjenning fra en administrator.",
            ),
        ])
        .getSpec(),
);
