const shortDate = new Intl.DateTimeFormat("nb-NO", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/Oslo",
});

export function formatShortDate(iso: string) {
    return shortDate.format(new Date(iso));
}
