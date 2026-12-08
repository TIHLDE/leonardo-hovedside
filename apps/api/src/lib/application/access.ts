import { getUserPermissions, hasPermission } from "@leonardo/auth/rbac";
import {
    type ApplicationType,
    applicationTypeVariants,
} from "@leonardo/db/schema";
import type { AppContext } from "~/lib/ctx";

const GROUP_OWNED_TYPES = new Set<ApplicationType>(["expense", "support"]);

const permissionsByType: Record<
    ApplicationType,
    { view: string[]; manage: string[] }
> = {
    expense: {
        view: ["applications:view", "applications:expense:view"],
        manage: ["applications:manage", "applications:expense:manage"],
    },
    support: {
        view: ["applications:view", "applications:support:view"],
        manage: ["applications:manage", "applications:support:manage"],
    },
    sports_support: {
        view: ["applications:view", "applications:sports-support:view"],
        manage: ["applications:manage", "applications:sports-support:manage"],
    },
    board_case: {
        view: ["applications:view", "applications:board-case:view"],
        manage: ["applications:manage", "applications:board-case:manage"],
    },
    company_contact: {
        view: ["company-contact:view"],
        manage: ["company-contact:manage"],
    },
};

export function viewPermissionsFor(type: ApplicationType): string[] {
    return permissionsByType[type].view;
}

export function managePermissionsFor(type: ApplicationType): string[] {
    return permissionsByType[type].manage;
}

export const ALL_VIEW_PERMISSIONS = applicationTypeVariants.flatMap((type) =>
    viewPermissionsFor(type),
);

export const ALL_MANAGE_PERMISSIONS = applicationTypeVariants.flatMap((type) =>
    managePermissionsFor(type),
);

export type ApplicationAccess = {
    type: ApplicationType;
    groupSlugs: string[] | null;
};

function scopedGroupSlugs(
    effective: string[],
    permissions: string[],
): string[] {
    const wanted = new Set(permissions);
    const slugs = new Set<string>();

    for (const raw of effective) {
        const at = raw.indexOf("@");
        if (at === -1) continue;
        const name = raw.slice(0, at);
        const scope = raw.slice(at + 1);
        if (!wanted.has(name)) continue;
        if (!scope.startsWith("group:")) continue;
        slugs.add(scope.slice("group:".length));
    }

    return [...slugs];
}

async function applicationAccess(
    ctx: AppContext,
    userId: string,
    permissionsFor: (type: ApplicationType) => string[],
): Promise<ApplicationAccess[]> {
    const effective = await getUserPermissions(ctx, userId);
    const access: ApplicationAccess[] = [];

    for (const type of applicationTypeVariants) {
        const permissions = permissionsFor(type);

        if (await hasPermission(ctx, userId, permissions)) {
            access.push({ type, groupSlugs: null });
            continue;
        }

        if (!GROUP_OWNED_TYPES.has(type)) continue;

        const groupSlugs = scopedGroupSlugs(effective, permissions);
        if (groupSlugs.length > 0) access.push({ type, groupSlugs });
    }

    return access;
}

export async function visibleApplicationAccess(
    ctx: AppContext,
    userId: string,
): Promise<ApplicationAccess[]> {
    return await applicationAccess(ctx, userId, viewPermissionsFor);
}

export async function visibleApplicationTypes(
    ctx: AppContext,
    userId: string,
): Promise<ApplicationType[]> {
    return (await visibleApplicationAccess(ctx, userId)).map((a) => a.type);
}

export async function manageableApplicationAccess(
    ctx: AppContext,
    userId: string,
): Promise<ApplicationAccess[]> {
    return await applicationAccess(ctx, userId, managePermissionsFor);
}

export async function manageableApplicationTypes(
    ctx: AppContext,
    userId: string,
): Promise<ApplicationType[]> {
    return (await manageableApplicationAccess(ctx, userId)).map((a) => a.type);
}

export function accessCovers(
    access: ApplicationAccess[],
    type: ApplicationType,
    groupSlug: string | null | undefined,
): boolean {
    const entry = access.find((a) => a.type === type);
    if (!entry) return false;
    if (entry.groupSlugs === null) return true;
    return Boolean(groupSlug) && entry.groupSlugs.includes(groupSlug as string);
}

export function applicationGroupSlug(application: {
    expense?: { groupSlug?: string | null } | null;
    support?: { groupSlug?: string | null } | null;
}): string | null {
    return (
        application.expense?.groupSlug ?? application.support?.groupSlug ?? null
    );
}
