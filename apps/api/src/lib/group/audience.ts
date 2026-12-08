import { HTTPException } from "hono/http-exception";
import { isMemberAudience } from "~/lib/auth";
import { isDerivedGroupType } from "~/lib/group";

export function assertMayListGroupMembers(
    group: { type: string },
    user: { approvalStatus?: string | null } | null | undefined,
): void {
    if (!isDerivedGroupType(group.type) || isMemberAudience(user)) return;

    throw new HTTPException(user ? 403 : 401, {
        message: "Du må være innlogget medlem for å se hvem som går i et kull.",
    });
}
