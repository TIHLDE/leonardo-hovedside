export function hasAnyPermission(
    granted: readonly string[],
    wanted: readonly string[],
) {
    return wanted.some((permission) => granted.includes(permission));
}
