import { hasPermission } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { AppContext } from "~/lib/ctx";
import { isDerivedGroupType, isGroupLeader, isGroupMember } from "~/lib/group";
import { hasActiveStudyProgram } from "~/lib/user/study";

type GroupRow = {
    slug: string;
    type: string;
    finesAdminId: string | null;
    finesActivated: boolean;
};

export async function isFinesEligibleMember(
    ctx: AppContext,
    userId: string,
    group: Pick<GroupRow, "slug" | "type">,
): Promise<boolean> {
    if (!(await isGroupMember(ctx, userId, group.slug))) {
        return false;
    }

    if (!isDerivedGroupType(group.type)) {
        return true;
    }

    const programSlug =
        group.type.toLowerCase() === "study" ? group.slug : null;

    return await hasActiveStudyProgram(ctx, userId, programSlug);
}

export async function requireFinesGroup(ctx: AppContext, groupSlug: string) {
    const group = await ctx.db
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

    if (!group.finesActivated) {
        throw new HTTPException(404, {
            message: `Fines are not activated for group "${groupSlug}"`,
        });
    }

    return group;
}

export async function canViewFines(
    ctx: AppContext,
    userId: string,
    group: GroupRow,
): Promise<boolean> {
    if (group.finesAdminId === userId) {
        return true;
    }

    if (await isFinesEligibleMember(ctx, userId, group)) {
        return true;
    }

    return await hasPermission(ctx, userId, "root");
}

export async function wasEverGroupMember(
    ctx: AppContext,
    userId: string,
    groupSlug: string,
): Promise<boolean> {
    if (await isGroupMember(ctx, userId, groupSlug)) {
        return true;
    }

    const stint = await ctx.db
        .select({ id: schema.groupMembershipHistory.id })
        .from(schema.groupMembershipHistory)
        .where(
            and(
                eq(schema.groupMembershipHistory.userId, userId),
                eq(schema.groupMembershipHistory.groupSlug, groupSlug),
            ),
        )
        .limit(1);

    return stint.length > 0;
}

export async function canUpdateFines(
    ctx: AppContext,
    userId: string,
    group: GroupRow,
): Promise<boolean> {
    if (group.finesAdminId === userId) {
        return true;
    }

    if (await isGroupLeader(ctx, userId, group.slug)) {
        return true;
    }

    return await hasPermission(ctx, userId, "root");
}
