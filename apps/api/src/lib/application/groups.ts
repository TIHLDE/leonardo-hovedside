const SELECTABLE_GROUP_TYPES = new Set([
    "subgroup",
    "committee",
    "interestgroup",
    "board",
    "association",
]);

export function isSelectableGroupType(type: string): boolean {
    return SELECTABLE_GROUP_TYPES.has(type.toLowerCase());
}

export const FINANCE_EMAIL = "ilvicepresidente@industrielldesign.no";

export function financeEmailForGroup(_slug: string): string {
    return FINANCE_EMAIL;
}
