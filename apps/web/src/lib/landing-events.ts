export const LANDING_EVENT_COUNT = 5;

export function pickLandingEvents<T>(
    upcomingSoonestFirst: readonly T[],
    pastNewestFirst: readonly T[],
    count = LANDING_EVENT_COUNT,
): T[] {
    const upcoming = upcomingSoonestFirst.slice(0, count).reverse();
    const past = pastNewestFirst.slice(0, count - upcoming.length);
    return [...upcoming, ...past];
}
