export const PERMISSION_REGISTRY = {
    roles: {
        actions: ["view", "create", "update", "delete", "assign"],
    },
    users: {
        actions: ["view", "create", "update", "delete", "manage"],
    },
    "api-keys": {
        actions: ["view", "create", "update", "delete"],
    },
    "oauth-clients": {
        actions: ["view", "create", "update", "delete", "manage"],
    },

    events: {
        actions: ["view", "create", "update", "delete", "manage"],
        registrations: {
            actions: ["view", "create", "delete", "checkin", "manage"],
        },
        feedback: {
            actions: ["view", "create", "update", "delete"],
        },
        payments: {
            actions: ["view", "create", "update", "delete", "refund"],
        },
        strikes: {
            actions: ["view", "create", "delete"],
        },
    },

    groups: {
        actions: ["view", "create", "update", "delete", "manage"],
    },
    forms: {
        actions: ["view", "create", "update", "delete", "manage"],
    },

    news: {
        actions: ["view", "create", "update", "delete", "manage"],
        reactions: {
            actions: ["create", "delete"],
        },
    },

    galleries: {
        actions: ["view", "create", "update", "delete", "manage"],
        pictures: {
            actions: ["create", "update", "delete"],
        },
    },

    toddel: {
        actions: ["create", "update", "delete", "manage"],
    },

    jobs: {
        actions: ["view", "create", "update", "delete", "manage"],
    },

    banners: {
        actions: ["view", "create", "update", "delete", "manage"],
    },

    applications: {
        actions: ["view", "manage"],
        expense: {
            actions: ["view", "manage"],
        },
        support: {
            actions: ["view", "manage"],
        },
        "sports-support": {
            actions: ["view", "manage"],
        },
        "board-case": {
            actions: ["view", "manage"],
        },
    },

    feedback: {
        actions: ["update", "delete", "manage"],
    },

    "company-contact": {
        actions: ["view", "manage"],
    },

    overheard: {
        actions: ["view", "update", "delete", "manage"],
    },
} as const;

export const SPECIAL_PERMISSIONS = ["root"] as const;

type Registry = typeof PERMISSION_REGISTRY;

type PermissionNode = {
    readonly actions: readonly string[];
    readonly [key: string]: readonly string[] | PermissionNode;
};

type ExtractPermissions<
    T extends PermissionNode,
    Prefix extends string = "",
> = {
    [K in keyof T]: K extends "actions"
        ? T[K] extends readonly string[]
            ? `${Prefix}${T[K][number]}`
            : never
        : T[K] extends PermissionNode
          ? ExtractPermissions<T[K], `${Prefix}${K & string}:`>
          : never;
}[keyof T];

type PermissionFromRegistry = {
    [K in keyof Registry]: Registry[K] extends PermissionNode
        ? ExtractPermissions<Registry[K], `${K & string}:`>
        : never;
}[keyof Registry];

type SpecialPermission = (typeof SPECIAL_PERMISSIONS)[number];

export type Permission = PermissionFromRegistry | SpecialPermission;

function flattenPermissionRegistry(
    node: PermissionNode,
    prefix: string,
): string[] {
    const names: string[] = [];

    for (const key of Object.keys(node)) {
        const value = node[key];

        if (key === "actions" && Array.isArray(value)) {
            for (const action of value) {
                names.push(`${prefix}${action}`);
            }
        } else if (
            typeof value === "object" &&
            value !== null &&
            !Array.isArray(value)
        ) {
            names.push(
                ...flattenPermissionRegistry(
                    value as PermissionNode,
                    `${prefix}${key}:`,
                ),
            );
        }
    }

    return names;
}

function flattenRegistry(registry: Registry): string[] {
    const names: string[] = [];
    for (const domain of Object.keys(registry)) {
        const node = registry[domain as keyof Registry] as PermissionNode;
        names.push(...flattenPermissionRegistry(node, `${domain}:`));
    }
    return names;
}

export const PERMISSIONS: readonly string[] = Object.freeze([
    ...flattenRegistry(PERMISSION_REGISTRY),
    ...SPECIAL_PERMISSIONS,
]);

export const PERMISSIONS_SET = new Set<string>(PERMISSIONS);

export function isPermission(name: string): name is Permission {
    return PERMISSIONS_SET.has(name);
}

export function getAllPermissions(): string[] {
    return [...PERMISSIONS];
}

export const GROUP_SCOPABLE_PERMISSIONS: readonly string[] = Object.freeze([
    "events:create",
    "events:update",
    "events:delete",
    "events:manage",
    "events:registrations:view",
    "events:registrations:create",
    "events:payments:view",
    "events:payments:refund",
    "roles:view",
    "roles:create",
    "roles:update",
    "roles:delete",
    "roles:assign",
    "forms:view",
    "forms:create",
    "forms:update",
    "forms:delete",
    "forms:manage",
    "applications:expense:view",
    "applications:expense:manage",
    "applications:support:view",
    "applications:support:manage",
    "groups:view",
    "groups:update",
    "groups:manage",
]);

const GROUP_SCOPABLE_SET = new Set<string>(GROUP_SCOPABLE_PERMISSIONS);

export function isGroupScopablePermission(name: string): boolean {
    return GROUP_SCOPABLE_SET.has(name);
}
