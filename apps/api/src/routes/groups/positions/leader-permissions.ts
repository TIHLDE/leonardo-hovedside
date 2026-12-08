import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import {
    canGrantPositionPermissions,
    canManageLeaderPermissions,
    canManagePositions,
    knownPermissions,
} from "~/lib/group/positions";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuth } from "~/middleware/auth";
import {
    leaderPermissionsSchema,
    updateLeaderPermissionsSchema,
} from "./schema";

export const getLeaderPermissionsRoute = route().get(
    "/:groupSlug/leader-permissions",
    describeRoute({
        tags: ["positions"],
        summary: "Get the group leader's permissions",
        operationId: "getGroupLeaderPermissions",
        description:
            "The permissions held by whoever currently leads the group, scoped to that group. Requires the same rights as managing the group's verv.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: leaderPermissionsSchema,
            description: "The leader's permissions",
        })
        .forbidden({ description: "Not authorized to manage this group" })
        .notFound({ description: "Group not found" })
        .build(),
    requireAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const user = c.get("user");
        const groupSlug = c.req.param("groupSlug");

        const [group] = await ctx.db
            .select({
                permissions: schema.group.leaderPermissions,
                globalPermissions: schema.group.leaderGlobalPermissions,
                title: schema.group.leaderTitle,
            })
            .from(schema.group)
            .where(eq(schema.group.slug, groupSlug))
            .limit(1);

        if (!group) {
            throw new HTTPException(404, {
                message: `Group with slug "${groupSlug}" not found`,
            });
        }

        if (!(await canManagePositions(ctx, user.id, groupSlug, "group"))) {
            throw new HTTPException(403, {
                message: "Not authorized to manage this group's permissions",
            });
        }

        return c.json({
            permissions: knownPermissions(group.permissions),
            globalPermissions: knownPermissions(group.globalPermissions ?? []),
            title: group.title,
        });
    },
);

export const updateLeaderPermissionsRoute = route().patch(
    "/:groupSlug/leader-permissions",
    describeRoute({
        tags: ["positions"],
        summary: "Set the group leader's permissions",
        operationId: "updateGroupLeaderPermissions",
        description:
            "Replace the permissions held by the group's leader. Granted scoped to this group, so they never reach another group's resources. Requires \"Tilganger\" (roles:create/groups:manage) for this group — the group's own leader may not edit their own access. You can only grant permissions you hold yourself for this group.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: leaderPermissionsSchema,
            description: "Updated",
        })
        .badRequest({
            description:
                "Unknown permission, or one that cannot apply to a single group",
        })
        .forbidden({
            description:
                "Not authorized (the group's own leader may not edit this), or granting permissions you lack",
        })
        .notFound({ description: "Group not found" })
        .build(),
    requireAuth,
    validator("json", updateLeaderPermissionsSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const user = c.get("user");
        const groupSlug = c.req.param("groupSlug");
        const body = c.req.valid("json");

        const [group] = await ctx.db
            .select({ slug: schema.group.slug, name: schema.group.name })
            .from(schema.group)
            .where(eq(schema.group.slug, groupSlug))
            .limit(1);

        if (!group) {
            throw new HTTPException(404, {
                message: `Group with slug "${groupSlug}" not found`,
            });
        }

        if (!(await canManageLeaderPermissions(ctx, user.id, groupSlug))) {
            throw new HTTPException(403, {
                message: "Not authorized to change this group's leader access",
            });
        }

        if (
            !(await canGrantPositionPermissions(
                ctx,
                user.id,
                groupSlug,
                body.permissions,
                "group",
            ))
        ) {
            throw new HTTPException(403, {
                message:
                    "You can only grant permissions you hold yourself for this group",
            });
        }

        if (
            body.globalPermissions !== undefined &&
            !(await canGrantPositionPermissions(
                ctx,
                user.id,
                groupSlug,
                body.globalPermissions,
                "global",
            ))
        ) {
            throw new HTTPException(403, {
                message:
                    "You can only grant permissions you hold yourself across all of Leonardo",
            });
        }

        const [updated] = await ctx.db
            .update(schema.group)
            .set({
                leaderPermissions: body.permissions,
                ...(body.globalPermissions === undefined
                    ? {}
                    : { leaderGlobalPermissions: body.globalPermissions }),
                ...(body.title === undefined
                    ? {}
                    : { leaderTitle: body.title?.trim() || null }),
            })
            .where(eq(schema.group.slug, groupSlug))
            .returning({
                permissions: schema.group.leaderPermissions,
                globalPermissions: schema.group.leaderGlobalPermissions,
                title: schema.group.leaderTitle,
            });

        return c.json({
            permissions: updated?.permissions ?? [],
            globalPermissions: updated?.globalPermissions ?? [],
            title: updated?.title ?? null,
        });
    },
);
