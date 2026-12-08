import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { type ClassStanding, computeClassStanding } from "~/lib/event/priority";
import { isMemberAudience } from "~/lib/auth";
import { assertGroupVisible } from "~/lib/group";
import { assertMayListGroupMembers } from "~/lib/group/audience";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import {
    type UserStudy,
    deriveStudyFromGroups,
    loadStudyGroupRows,
} from "~/lib/user/study";
import { captureAuth } from "~/middleware/auth";
import { memberListSchema } from "../schema";

export const listMembersRoute = route().get(
    "/:groupSlug/members",
    describeRoute({
        tags: ["groups"],
        summary: "List group members",
        operationId: "listGroupMembers",
        description: "Retrieve a list of all members in a group.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: memberListSchema,
            description: "List of members retrieved successfully",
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

        const members = await db.query.groupMembership.findMany({
            where: { groupSlug },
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

        if (!isMemberAudience(viewer)) {
            return c.json(
                members.map((member) => ({
                    ...member,
                    user: {
                        ...member.user,
                        username: null,
                        studyProgram: null,
                        studyStartYear: null,
                        classYear: null,
                        isAlumni: false,
                    },
                })),
            );
        }

        const userIds = members.map((m) => m.userId);
        const groupsByUser = await loadStudyGroupRows(c.get("ctx"), userIds);

        const studyByUser = new Map<string, UserStudy>();
        const standingByUser = new Map<string, ClassStanding>();
        for (const [userId, groups] of groupsByUser) {
            studyByUser.set(userId, deriveStudyFromGroups(groups));
            standingByUser.set(userId, computeClassStanding(groups));
        }

        return c.json(
            members.map((member) => ({
                ...member,
                user: {
                    ...member.user,
                    studyProgram:
                        studyByUser.get(member.userId)?.studyProgram ?? null,
                    studyStartYear:
                        studyByUser.get(member.userId)?.studyStartYear ?? null,
                    ...(standingByUser.get(member.userId) ?? {
                        classYear: null,
                        isAlumni: false,
                    }),
                },
            })),
        );
    },
);
