import { AuthUser } from "@leonardo/auth";
import type { AppContext } from "~/lib/ctx";
import { HTTPAppException } from "~/lib/errors";

export function getBearerTokenFromHeader(authHeader: string | undefined) {
    if (authHeader == null) return undefined;
    if (!authHeader.toLowerCase().startsWith("bearer ")) return undefined;
    const token = authHeader.slice("bearer ".length);
    return token;
}

export function userFromClaims(sub: string, payload: Record<string, unknown>) {
    const now = new Date(0);
    return {
        id: sub,
        email: typeof payload.email === "string" ? payload.email : "",
        name: typeof payload.name === "string" ? payload.name : "",
        emailVerified: false,
        role: null,
        image: null,
        username: null,
        displayUsername: null,
        banned: null,
        banReason: null,
        banExpires: null,
        settings: null,
        approvalStatus: null,
        isPendingApproval: false,
        createdAt: now,
        updatedAt: now,
    } as unknown as AuthUser;
}

function isBanned(row: { banned: boolean | null; banExpires: Date | null }) {
    if (!row.banned) return false;
    return !row.banExpires || row.banExpires > new Date();
}

export async function userFromToken(
    ctx: AppContext,
    sub: string,
    payload: Record<string, unknown>,
): Promise<AuthUser> {
    const user = userFromClaims(sub, payload);
    const row = await ctx.db.query.user.findFirst({
        where: { id: sub },
        columns: { approvalStatus: true, banned: true, banExpires: true },
    });
    if (!row) return user;
    if (isBanned(row)) throw HTTPAppException.Unauthorized();
    return {
        ...user,
        approvalStatus: row.approvalStatus,
        isPendingApproval: row.approvalStatus === "pending",
    } as AuthUser;
}

export function isMemberAudience(
    user: { approvalStatus?: string | null } | null | undefined,
): boolean {
    if (!user) return false;
    return user.approvalStatus !== "pending";
}
