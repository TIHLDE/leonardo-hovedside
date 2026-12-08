import { hasPermission } from "@leonardo/auth/rbac";
import { isGroupLeader } from "~/lib/group";
import type { AppContext } from "~/lib/ctx";

type GroupRow = { slug: string; finesAdminId: string | null };

export async function canManageLaws(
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
