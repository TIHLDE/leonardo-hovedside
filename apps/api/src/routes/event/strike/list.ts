import { getPermissionGroupScopes } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { EmptyFilter, and, eq, gte, inArray, sql } from "drizzle-orm";
import { createMiddleware } from "hono/factory";
import { validator } from "hono-openapi";
import z from "zod";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    PaginationSchema,
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "~/middleware/pagination";
import { strikePermissions } from "~/lib/event/access";
import { getStrikeActiveCutoff } from "~/lib/event/strikes";
import { strikeListResponseSchema } from "./schema";

type StrikeTable = typeof schema.eventStrike;

const requireStrikePermission = requireAccess({
    permission: strikePermissions("view"),
    anyGroupScope: true,
});

const requireStrikeAccess = createMiddleware(async (c, next) => {
    const user = c.get("user");
    if (user && c.req.query("userId") === user.id) {
        await next();
        return;
    }
    return requireStrikePermission(c, next);
});

export const listStrikesRoute = route().get(
    "/strikes",
    describeRoute({
        tags: ["strikes"],
        summary: "List strikes",
        operationId: "listStrikes",
        description:
            "Retrieve a paginated list of all strikes (prikker), including the affected user and the related event. Optionally filter by user. Requires 'events:strikes:view' or 'events:manage' permission, except when filtering on your own user ID.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: strikeListResponseSchema,
            description: "OK",
        })
        .forbidden({
            description:
                "Requires events:strikes:view or events:manage permission, unless reading your own strikes",
        })
        .build(),
    requireAuth,
    requireStrikeAccess,
    validator(
        "query",
        PaginationSchema.extend({
            userId: z.string().optional().describe("Filter strikes by user ID"),
        }),
    ),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const { pageSize, page, userId } = c.req.valid("query");
        const isOwnStrikes = userId === c.get("user").id;

        const pageOffset = getPageOffset(page, pageSize);
        const activeCutoff = getStrikeActiveCutoff();

        const scopes = isOwnStrikes
            ? "*"
            : await getPermissionGroupScopes(
                  ctx,
                  c.get("user").id,
                  strikePermissions("view"),
              );

        const groupFilter = (strike: StrikeTable) =>
            scopes === "*"
                ? undefined
                : inArray(
                      strike.eventId,
                      db
                          .select({ id: schema.event.id })
                          .from(schema.event)
                          .where(
                              scopes.length > 0
                                  ? inArray(
                                        schema.event.organizerGroupSlug,
                                        scopes,
                                    )
                                  : sql`false`,
                          ),
                  );

        const filters = (strike: StrikeTable) =>
            and(
                gte(strike.createdAt, activeCutoff),
                userId ? eq(strike.userId, userId) : undefined,
                groupFilter(strike),
            );

        const totalCount = await db.$count(
            schema.eventStrike,
            filters(schema.eventStrike),
        );

        const strikes = await db.query.eventStrike.findMany({
            where: { RAW: (strike) => filters(strike) ?? EmptyFilter },
            orderBy: { createdAt: "desc" },
            limit: pageSize,
            offset: pageOffset,
            with: {
                user: {
                    columns: { id: true, name: true },
                    extras: userImageExtra,
                },
                event: {
                    columns: { id: true, title: true, slug: true },
                },
            },
        });

        const totalPages = getTotalPages(totalCount, pageSize);

        return c.json({
            totalCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            strikes: strikes.map((strike) => ({
                id: strike.id,
                userId: strike.userId,
                eventId: strike.eventId,
                count: strike.count,
                reason: strike.reason,
                createdAt: strike.createdAt.toISOString(),
                user: strike.user,
                event: strike.event,
            })),
        } satisfies z.infer<typeof strikeListResponseSchema>);
    },
);
