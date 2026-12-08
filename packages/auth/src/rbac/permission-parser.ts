export const GLOBAL_SCOPE = "*";

export type ParsedPermission = {
    permission: string;
    scope: string;
};

export function parsePermission(raw: string): ParsedPermission {
    const parts = raw.split("@");

    if (parts.length === 1) {
        const perm = parts[0];
        if (!perm) {
            throw new Error("Invalid permission format: empty string");
        }
        return { permission: perm.trim(), scope: GLOBAL_SCOPE };
    }

    if (parts.length === 2) {
        const perm = parts[0];
        const scopePart = parts[1];
        if (!perm || !scopePart) {
            throw new Error(
                `Invalid permission format: "${raw}". Both permission and scope must be non-empty`,
            );
        }
        return {
            permission: perm.trim(),
            scope: scopePart.trim(),
        };
    }

    throw new Error(
        `Invalid permission format: "${raw}". Expected "permission" or "permission@scope"`,
    );
}

export function parsePermissions(raw: string[]): ParsedPermission[] {
    return raw.map(parsePermission);
}

export function formatPermission(permission: string, scope: string): string {
    return scope === GLOBAL_SCOPE ? permission : `${permission}@${scope}`;
}

export function hasScope(raw: string): boolean {
    return raw.includes("@");
}

export function getPermissionName(raw: string): string {
    return parsePermission(raw).permission;
}

export function getPermissionScope(raw: string): string {
    return parsePermission(raw).scope;
}

export function matchesPermission(
    grantedRaw: string,
    requiredPermission: string,
    requiredScope: string,
): boolean {
    const granted = parsePermission(grantedRaw);

    if (granted.permission !== requiredPermission) {
        return false;
    }

    if (granted.scope === GLOBAL_SCOPE) {
        return true;
    }

    return granted.scope === requiredScope;
}
