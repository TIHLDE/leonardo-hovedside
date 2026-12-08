import { hasScopedPermission } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import {
    addUserToGroup,
    allowsMultipleLeaders,
    allowsNonMemberLeader,
    isDerivedGroupType,
    updateGroupMemberRole,
} from "~/lib/group";
import { isGroupLeader } from "~/lib/group/middleware";
import { canGrantGroupMembership } from "~/lib/group/positions";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    updateMemberRoleResponseSchema,
    updateMemberRoleSchema,
} from "../schema";

export const updateMemberRoleRoute = route().patch(
    "/:groupSlug/members/:userId",
    describeRoute({
        tags: ["groups"],
        summary: "Update member role",
        operationId: "updateGroupMemberRole",
        description:
            "Update a member's role in a group. Requires 'groups:manage' (globally or scoped to the group), or being the group's leader — a sitting leader may only hand the leadership over to someone else, or, in an interest group, set a leader back to member while another leader remains.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateMemberRoleResponseSchema,
            description: "Member role updated successfully",
        })
        .notFound({ description: "Group, user, or membership not found" })
        .build(),
    requireAuth,
    requireAccess({
        permission: "groups:manage",
        scope: (c) => `group:${c.req.param("groupSlug")}`,
        ownership: { param: "groupSlug", check: isGroupLeader },
    }),
    validator("json", updateMemberRoleSchema),
    async (c) => {
        const body = c.req.valid("json");
        const groupSlug = c.req.param("groupSlug");
        const userId = c.req.param("userId");
        const ctx = c.get("ctx");
        const { db } = ctx;
        const asSittingLeader =
            c.get("isResourceOwner") === true &&
            !(await hasScopedPermission(
                ctx,
                c.get("user").id,
                "groups:manage",
                `group:${groupSlug}`,
            ));

        if (asSittingLeader && body.role === "leader") {
            if (userId === c.get("user")?.id) {
                throw new HTTPException(400, {
                    message: "You are already the leader of this group",
                });
            }
        }

        const group = await db
            .select()
            .from(schema.group)
            .where(eq(schema.group.slug, groupSlug))
            .limit(1)
            .then((res) => res[0]);

        if (!group) {
            throw new HTTPException(404, {
                message: `Group with slug "${groupSlug}" not found`,
            });
        }

        if (isDerivedGroupType(group.type)) {
            throw new HTTPException(400, {
                message: `Membership of "${groupSlug}" follows the member's Feide study programme and cannot be edited directly`,
            });
        }

        if (asSittingLeader && body.role === "member") {
            if (!allowsMultipleLeaders(group.type)) {
                throw new HTTPException(403, {
                    message:
                        "Changing a member's role requires the 'groups:manage' permission",
                });
            }
            const otherLeader = await db.query.groupMembership.findFirst({
                where: {
                    groupSlug,
                    role: "leader",
                    userId: { ne: userId },
                },
            });
            if (!otherLeader) {
                throw new HTTPException(400, {
                    message: "A group cannot be left without a leader",
                });
            }
        }

        if (
            body.role === "leader" &&
            !(await canGrantGroupMembership(
                ctx,
                c.get("user").id,
                group,
                "leader",
            ))
        ) {
            throw new HTTPException(403, {
                message:
                    "You can only appoint a leader when you hold the Leonardo-wide permissions that come with it",
            });
        }

        const membership = await db
            .select()
            .from(schema.groupMembership)
            .where(
                and(
                    eq(schema.groupMembership.userId, userId),
                    eq(schema.groupMembership.groupSlug, groupSlug),
                ),
            )
            .limit(1)
            .then((res) => res[0]);

        if (!membership) {
            if (body.role !== "leader" || !allowsNonMemberLeader(group)) {
                throw new HTTPException(404, {
                    message: `User "${userId}" is not a member of group "${groupSlug}"`,
                });
            }

            const incoming = await db
                .select({ id: schema.user.id })
                .from(schema.user)
                .where(eq(schema.user.id, userId))
                .limit(1)
                .then((res) => res[0]);

            if (!incoming) {
                throw new HTTPException(404, {
                    message: `User with ID "${userId}" not found`,
                });
            }

            await addUserToGroup(ctx, userId, groupSlug, "leader");

            return c.json({ message: "Member role updated successfully" }, 200);
        }

        await updateGroupMemberRole(ctx, userId, groupSlug, body.role);

        return c.json(
            {
                message: "Member role updated successfully",
            },
            200,
        );
    },
);
