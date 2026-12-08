const OSLO_YEAR_MONTH_FORMAT = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Oslo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export function osloDateParts(
    now: Date,
): [year: number, month: number, day: number] {
    const [year, month, day] = OSLO_YEAR_MONTH_FORMAT.format(now)
        .split("-")
        .map(Number) as [number, number, number];
    return [year, month - 1, day];
}

export function currentAcademicYear(now = new Date()): number {
    const [year, month] = osloDateParts(now);
    return month >= 7 ? year : year - 1;
}

export function computeClassYear(startYear: number, now = new Date()): number {
    return currentAcademicYear(now) - startYear + 1;
}

export const MASTER_STUDY_SLUGS = ["digital-samhandling"] as const;

export const MIN_CLASS_YEAR = 1;
export const MAX_CLASS_YEAR = 5;

export const MASTER_CLASS_OFFSET = 3;

export function isMasterStudySlug(slug: string | null | undefined): boolean {
    return (
        slug != null && (MASTER_STUDY_SLUGS as readonly string[]).includes(slug)
    );
}

export function programmeLength(slug: string | null | undefined): number {
    return isMasterStudySlug(slug) ? MAX_CLASS_YEAR : 3;
}
