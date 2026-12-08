import { hasScopedPermission } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { HTTPException } from "hono/http-exception";
import { isGroupFormOpen, userHasSubmitted } from "~/lib/form/service";
import { assertGroupVisible } from "~/lib/group";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuth } from "~/middleware/auth";
import { groupFormListSchema } from "../schema";

export const listGroupFormsRoute = route().get(
    "/:slug/forms",
    describeRoute({
        tags: ["groups", "forms"],
        summary: "List group forms",
        operationId: "listGroupForms",
        description: "Get all forms for a group, filtered by user permissions",
    })
        .schemaResponse({
            statusCode: 200,
            schema: groupFormListSchema,
            description: "Success",
        })
        .notFound({ description: "Group not found" })
        .forbidden({
            description: "The group is private and you are not a member",
        })
        .build(),
    requireAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const user = c.get("user");
        const groupSlug = c.req.param("slug");

        if (!user) {
            throw new HTTPException(401, {
                message: "Authentication required",
            });
        }

        const group = await db.query.group.findFirst({
            where: { slug: groupSlug },
        });

        if (!group) {
            throw new HTTPException(404, {
                message: "Group not found",
            });
        }

        await assertGroupVisible(ctx, group, user.id);

        const membership = await db.query.groupMembership.findFirst({
            where: { groupSlug, userId: user.id },
        });

        const isMember = !!membership;

        const canManageForms =
            membership?.role === "leader" ||
            (await hasScopedPermission(
                ctx,
                user.id,
                ["forms:update", "forms:manage"],
                `group:${groupSlug}`,
            ));

        const groupForms = await db.query.formGroupForm.findMany({
            where: { groupSlug },
            with: {
                form: true,
            },
        });

        const visibleForms = groupForms.filter((gf) => {
            if (canManageForms) return true;

            const isOpenNow = isGroupFormOpen(gf) && !group.archivedAt;

            if (isMember && isOpenNow) return true;

            return isOpenNow && !gf.onlyForGroupMembers;
        });

        const formsWithAnswers = await Promise.all(
            visibleForms.map(async (groupForm) => {
                const hasAnswered = await userHasSubmitted(
                    db,
                    groupForm.form.id,
                    user.id,
                );

                return {
                    id: groupForm.form.id,
                    title: groupForm.form.title,
                    description: groupForm.form.description,
                    group: groupForm.groupSlug,
                    email_receiver_on_submit: groupForm.emailReceiverOnSubmit,
                    can_submit_multiple: groupForm.canSubmitMultiple,
                    is_open_for_submissions: groupForm.isOpenForSubmissions,
                    opens_at: groupForm.opensAt?.toISOString() ?? null,
                    closes_at: groupForm.closesAt?.toISOString() ?? null,
                    is_open_now:
                        isGroupFormOpen(groupForm) && !group.archivedAt,
                    only_for_group_members: groupForm.onlyForGroupMembers,
                    resource_type: "GroupForm",
                    viewer_has_answered: hasAnswered,
                    created_at: groupForm.form.createdAt.toISOString(),
                    updated_at: groupForm.form.updatedAt.toISOString(),
                };
            }),
        );

        formsWithAnswers.sort((a, b) =>
            b.created_at.localeCompare(a.created_at),
        );

        return c.json(formsWithAnswers);
    },
);
