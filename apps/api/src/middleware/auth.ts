import type { AuthSession, AuthUser } from "@leonardo/auth";
import { createMiddleware } from "hono/factory";
import { describeMiddleware, describeMiddlewareRoute } from "~/lib/openapi";
import type { AppContext } from "../lib/ctx";

import { HTTPAppException } from "~/lib/errors";
import type { LoggerType } from "./logger";

type AuthVariables = {
    user: AuthUser;
    session?: AuthSession;
    ctx: AppContext;
};

export function assertApproved(user: AuthUser): void {
    if (user.approvalStatus === "pending") {
        throw HTTPAppException.Forbidden(
            "Kontoen din venter på godkjenning fra en administrator.",
        );
    }
}

const authMiddleware = (options: { allowPendingApproval: boolean }) =>
    createMiddleware<{ Variables: AuthVariables & { logger: LoggerType } }>(
        async (c, next) => {
            const guard = (user: AuthUser) => {
                if (!options.allowPendingApproval) assertApproved(user);
            };
            const { auth } = c.get("ctx");
            const session = await auth.api.getSession({
                headers: c.req.raw.headers,
            });
            if (!session) throw HTTPAppException.Unauthorized();

            guard(session.user);
            c.set("user", session.user);
            c.set("session", session.session);
            c.set("logger", c.get("logger").child({ userId: session.user.id }));

            await next();
        },
    );

export const requireAuth = describeMiddleware(
    authMiddleware({ allowPendingApproval: false }),
    describeMiddlewareRoute()
        .errorResponses([
            HTTPAppException.Unauthorized(),
            HTTPAppException.Forbidden(
                "Kontoen din venter på godkjenning fra en administrator.",
            ),
        ])
        .getSpec(),
);

export const requireAuthAllowPending = describeMiddleware(
    authMiddleware({ allowPendingApproval: true }),
    describeMiddlewareRoute()
        .errorResponses([HTTPAppException.Unauthorized()])
        .getSpec(),
);

export const captureAuth = createMiddleware<{
    Variables: Partial<AuthVariables> & { ctx: AppContext } & {
        logger: LoggerType;
    };
}>(async (c, next) => {
    const { auth } = c.get("ctx");
    const session = await auth.api.getSession({
        headers: c.req.raw.headers,
    });
    if (session) {
        c.set("user", session.user);
        c.set("session", session.session);
        c.set("logger", c.get("logger").child({ userId: session.user.id }));
    }

    await next();
});
