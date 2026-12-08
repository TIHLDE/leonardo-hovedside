import { hasPermission } from "@leonardo/auth/rbac";
import { HTTPException } from "hono/http-exception";
import type { AppContext } from "~/lib/ctx";

export async function assertHoldsEveryPermission(
    ctx: AppContext,
    userId: string,
    permissions: readonly string[],
): Promise<void> {
    for (const permission of permissions) {
        if (!(await hasPermission(ctx, userId, permission))) {
            throw new HTTPException(403, {
                message: `Du kan ikke gi '${permission}' fordi du ikke har den selv`,
            });
        }
    }
}
