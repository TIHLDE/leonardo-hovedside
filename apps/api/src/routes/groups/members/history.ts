import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { isMemberAudience } from "~/lib/auth";
import { assertGroupVisible } from "~/lib/group";
import { assertMayListGroupMembers } from "~/lib/group/audience";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import { captureAuth } from "~/middleware/auth";
import { formerMemberListSchema } from "../schema";

export const listFormerMembersRoute = route().get(
    "/:groupSlug/members/history",
    describeRoute({
        tags: ["groups"],
        summary: "List former group members",
        operationId: "listGroupFormerMembers",
        description:
            "Retrieve the group's ended memberships — the people who used to be members. Anyone currently in the group is excluded, and a member with several stints is listed once, by their most recent one.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: formerMemberListSchema,
            description: "List of former members retrieved successfully",
        })
        .notFound({ description: "Group not found" })
        .unauthorized({
            description: "Study and cohort groups require a signed-in member",
        })
        .forbidden({
            description:
                "The group is private and you are not a member, or it is a study or cohort group and you are not an approved member",
        })
        .build(),
    captureAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const groupSlug = c.req.param("groupSlug");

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

        const viewer = c.get("user");
        await assertGroupVisible(ctx, group, viewer?.id);
        assertMayListGroupMembers(group, viewer);
        const showsMemberDetails = isMemberAudience(viewer);

        const entries = await db.query.groupMembershipHistory.findMany({
            where: { groupSlug },
            orderBy: { endedAt: "desc" },
            with: {
                user: {
                    columns: {
                        id: true,
                        name: true,
                        username: true,
                    },
                    extras: userImageExtra,
                },
            },
        });

        const current = await db
            .select({ userId: schema.groupMembership.userId })
            .from(schema.groupMembership)
            .where(eq(schema.groupMembership.groupSlug, groupSlug));
        const currentIds = new Set(current.map((m) => m.userId));

        const seen = new Set<string>();
        const formerMembers = entries.filter((entry) => {
            if (currentIds.has(entry.userId) || seen.has(entry.userId)) {
                return false;
            }
            seen.add(entry.userId);
            return true;
        });

        return c.json(
            formerMembers.map((entry) => ({
                id: entry.id,
                userId: entry.userId,
                groupSlug: entry.groupSlug,
                role: entry.role,
                startedAt: entry.startedAt.toISOString(),
                endedAt: entry.endedAt.toISOString(),
                user: showsMemberDetails
                    ? entry.user
                    : { ...entry.user, username: null },
            })),
        );
    },
);
