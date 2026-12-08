export function getBearerTokenFromHeader(authHeader: string | undefined) {
    if (authHeader == null) return undefined;
    if (!authHeader.toLowerCase().startsWith("bearer ")) return undefined;
    const token = authHeader.slice("bearer ".length);
    return token;
}

export function isMemberAudience(
    user: { approvalStatus?: string | null } | null | undefined,
): boolean {
    if (!user) return false;
    return user.approvalStatus !== "pending";
}
