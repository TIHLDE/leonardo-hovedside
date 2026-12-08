import type { AuthSession, AuthUser } from "@leonardo/auth";
import { hasPermission, hasScopedPermission } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { HTTPException } from "hono/http-exception";
import type { AppContext } from "~/lib/ctx";
import type { OwnershipChecker } from "~/middleware/access";

type Variables = {
    user: AuthUser | null;
    session: AuthSession | null;
    ctx: AppContext;
    isResourceOwner?: boolean;
};

export const DEFAULT_STATUSES = ["registered", "attended", "no_show"] as const;

export const EVENT_ARRANGER_PERMISSIONS = [
    "events:update",
    "events:manage",
] as const;

export function strikePermissions(action: "view" | "create" | "delete") {
    return [`events:strikes:${action}`, ...EVENT_ARRANGER_PERMISSIONS];
}

export async function getEventOrganizerGroup(
    ctx: AppContext,
    eventId: string,
): Promise<string | null> {
    const [event] = await ctx.db
        .select({ organizerGroupSlug: schema.event.organizerGroupSlug })
        .from(schema.event)
        .where(eq(schema.event.id, eventId))
        .limit(1);

    return event?.organizerGroupSlug ?? null;
}

export async function canActOnEvent(
    ctx: AppContext,
    userId: string,
    eventId: string,
    permission: string | string[],
): Promise<boolean> {
    const groupSlug = await getEventOrganizerGroup(ctx, eventId);

    return groupSlug
        ? hasScopedPermission(ctx, userId, permission, `group:${groupSlug}`)
        : hasPermission(ctx, userId, permission);
}

export async function canActOnEventsForGroup(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
    permission: string | string[],
): Promise<boolean> {
    return hasScopedPermission(ctx, userId, permission, `group:${groupSlug}`);
}

type RequireEventAccessOptions = {
    permission: string | string[];
    param?: string;
    ownership?: OwnershipChecker;
};

export const requireEventAccess = (options: RequireEventAccessOptions) =>
    createMiddleware<{ Variables: Variables }>(async (c, next) => {
        const user = c.get("user");
        if (!user) {
            throw new HTTPException(401, {
                message: "Authentication required",
            });
        }

        const ctx = c.get("ctx");
        const eventId = c.req.param(options.param ?? "eventId");
        if (!eventId) {
            throw new HTTPException(400, { message: "Event ID required" });
        }

        if (options.ownership) {
            if (await options.ownership(ctx, eventId, user.id)) {
                c.set("isResourceOwner", true);
                await next();
                return;
            }
        }

        if (!(await canActOnEvent(ctx, user.id, eventId, options.permission))) {
            const permStr = Array.isArray(options.permission)
                ? options.permission.join(" or ")
                : options.permission;
            throw new HTTPException(403, {
                message: `Forbidden - requires permission: ${permStr} (globally or for the arranging group)`,
            });
        }

        c.set("isResourceOwner", false);
        await next();
    });
