export const OSLO_TIME_ZONE = "Europe/Oslo";

const OSLO_LONG_DATE = new Intl.DateTimeFormat("nb-NO", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "long",
    day: "numeric",
});

export function formatOsloDate(value: Date | string | number): string {
    return OSLO_LONG_DATE.format(new Date(value));
}
