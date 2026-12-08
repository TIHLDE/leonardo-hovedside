import {
    type AuthSession,
    type AuthUser,
    sessionUserFields,
} from "@leonardo/auth";
import {
    type VerifiedAccessToken,
    verifyJWTAccessToken,
} from "@leonardo/auth/oauth-verify";
import { createMiddleware } from "hono/factory";
import { describeMiddleware, describeMiddlewareRoute } from "~/lib/openapi";
import type { AppContext } from "../lib/ctx";

import { HTTPAppException } from "~/lib/errors";
import type { LoggerType } from "./logger";
import { getBearerTokenFromHeader, userFromToken } from "~/lib/auth";

type AuthVariables = {
    user: AuthUser;
    session?: AuthSession;
    oauthClient?: { clientId: string; scopes: string[] };
    ctx: AppContext;
};

async function sessionFromVerifiedToken(
    ctx: AppContext,
    verified: VerifiedAccessToken,
): Promise<{ user: AuthUser; session: AuthSession } | null> {
    if (!verified.sessionId) return null;

    const session = await ctx.db.query.session.findFirst({
        where: { id: verified.sessionId },
    });
    if (!session || session.userId !== verified.sub) return null;
    if (session.expiresAt <= new Date()) return null;

    const [user, fields] = await Promise.all([
        ctx.db.query.user.findFirst({
            where: { id: verified.sub },
            columns: { approvedAt: false, approvedBy: false },
        }),
        sessionUserFields(ctx.db, verified.sub),
    ]);
    if (!user) return null;

    return {
        user: { ...user, ...fields },
        session: session as AuthSession,
    };
}

function setVerifiedOAuthClient(
    c: {
        set: (
            key: "oauthClient",
            value: { clientId: string; scopes: string[] },
        ) => void;
    },
    verified: VerifiedAccessToken,
) {
    if (verified.clientId) {
        c.set("oauthClient", {
            clientId: verified.clientId,
            scopes: verified.scopes,
        });
    }
}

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
            const bearer = getBearerTokenFromHeader(
                c.req.header("Authorization"),
            );
            const verified = await verifyJWTAccessToken(
                auth,
                bearer ?? undefined,
            );
            if (verified) {
                const hydrated = await sessionFromVerifiedToken(
                    c.get("ctx"),
                    verified,
                );
                if (hydrated) {
                    guard(hydrated.user);
                    c.set("user", hydrated.user);
                    c.set("session", hydrated.session);
                    setVerifiedOAuthClient(c, verified);
                    c.set(
                        "logger",
                        c.get("logger").child({
                            userId: verified.sub,
                            ...(verified.clientId
                                ? { oauthClientId: verified.clientId }
                                : {}),
                        }),
                    );

                    await next();
                    return;
                }

                if (!verified.sessionId) {
                    const user = await userFromToken(
                        c.get("ctx"),
                        verified.sub,
                        verified.payload,
                    );
                    guard(user);
                    c.set("user", user);
                    setVerifiedOAuthClient(c, verified);
                    c.set(
                        "logger",
                        c.get("logger").child({
                            userId: verified.sub,
                            ...(verified.clientId
                                ? { oauthClientId: verified.clientId }
                                : {}),
                        }),
                    );

                    await next();
                    return;
                }
            }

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
    const bearer = getBearerTokenFromHeader(c.req.header("Authorization"));
    const verified = await verifyJWTAccessToken(auth, bearer ?? undefined);
    if (verified) {
        const hydrated = await sessionFromVerifiedToken(c.get("ctx"), verified);
        if (hydrated) {
            c.set("user", hydrated.user);
            c.set("session", hydrated.session);
            setVerifiedOAuthClient(c, verified);
            c.set("logger", c.get("logger").child({ userId: verified.sub }));

            await next();
            return;
        }

        if (!verified.sessionId) {
            c.set(
                "user",
                await userFromToken(
                    c.get("ctx"),
                    verified.sub,
                    verified.payload,
                ),
            );
            setVerifiedOAuthClient(c, verified);
            c.set("logger", c.get("logger").child({ userId: verified.sub }));

            await next();
            return;
        }
    }

    if (!verified || verified.sessionId) {
        const session = await auth.api.getSession({
            headers: c.req.raw.headers,
        });
        if (session) {
            c.set("user", session.user);
            c.set("session", session.session);
            c.set("logger", c.get("logger").child({ userId: session.user.id }));
        }

        await next();
        return;
    }
});
