import type { AuthSession, AuthUser } from "@leonardo/auth";
import {
    hasPermission,
    hasPermissionInAnyGroupScope,
    hasScopedPermission,
} from "@leonardo/auth/rbac";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppContext } from "~/lib/ctx";

type Variables = {
    user: AuthUser | null;
    session: AuthSession | null;
    ctx: AppContext;
    isResourceOwner?: boolean;
};

export type OwnershipChecker = (
    ctx: AppContext,
    resourceId: string,
    userId: string,
) => Promise<boolean>;

export type RequireAccessOptions = {
    permission: string | string[];

    scope?: (c: Context<{ Variables: Variables }>) => string;

    anyGroupScope?: boolean;

    ownership?: {
        param: string;
        check: OwnershipChecker;
    };
};

export const requireAccess = (options: RequireAccessOptions) =>
    createMiddleware<{ Variables: Variables }>(async (c, next) => {
        const user = c.get("user");

        if (!user) {
            throw new HTTPException(401, {
                message: "Authentication required",
            });
        }

        const ctx = c.get("ctx");

        if (options.ownership) {
            const resourceId = c.req.param(options.ownership.param);
            if (!resourceId) {
                throw new HTTPException(400, {
                    message: `Resource ID parameter '${options.ownership.param}' required`,
                });
            }

            const isOwner = await options.ownership.check(
                ctx,
                resourceId,
                user.id,
            );
            if (isOwner) {
                c.set("isResourceOwner", true);
                await next();
                return;
            }
        }

        let hasAccess = false;

        if (options.scope) {
            const scope = options.scope(c);
            hasAccess = await hasScopedPermission(
                ctx,
                user.id,
                options.permission,
                scope,
            );
        } else if (!options.anyGroupScope) {
            hasAccess = await hasPermission(ctx, user.id, options.permission);
        }

        if (!hasAccess && options.anyGroupScope) {
            hasAccess = await hasPermissionInAnyGroupScope(
                ctx,
                user.id,
                options.permission,
            );
        }

        if (!hasAccess) {
            const permStr = Array.isArray(options.permission)
                ? options.permission.join(" or ")
                : options.permission;
            const scopeStr =
                options.scope || options.anyGroupScope
                    ? " (globally or scoped)"
                    : "";
            throw new HTTPException(403, {
                message: `Forbidden - requires permission: ${permStr}${scopeStr}`,
            });
        }

        c.set("isResourceOwner", false);
        await next();
    });
