const SELECTABLE_GROUP_TYPES = new Set([
    "subgroup",
    "committee",
    "interestgroup",
    "board",
    "tihlde",
]);

export function isSelectableGroupType(type: string): boolean {
    return SELECTABLE_GROUP_TYPES.has(type.toLowerCase());
}

export function financeEmailForGroup(slug: string): string {
    return `okonomiansvarlig.${slug}@tihlde.org`;
}
