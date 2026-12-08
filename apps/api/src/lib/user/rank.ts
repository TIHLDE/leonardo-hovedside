import { userCanActOnUser } from "@leonardo/auth/roles";
import { HTTPException } from "hono/http-exception";
import type { AppContext } from "~/lib/ctx";

export async function assertCanActOnUser(
    ctx: AppContext,
    actorId: string,
    targetUserId: string,
): Promise<void> {
    if (await userCanActOnUser(ctx, actorId, targetUserId)) return;
    throw new HTTPException(403, {
        message: "Du kan ikke endre en bruker med høyere rolle enn din egen",
    });
}
