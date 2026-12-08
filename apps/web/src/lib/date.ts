const TIME_ZONE = "Europe/Oslo";

const shortDate = new Intl.DateTimeFormat("nb-NO", {
    day: "numeric",
    month: "short",
    timeZone: TIME_ZONE,
});

const longDate = new Intl.DateTimeFormat("nb-NO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: TIME_ZONE,
});

const clock = new Intl.DateTimeFormat("nb-NO", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZone: TIME_ZONE,
});

const dayKey = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

export function formatShortDate(iso: string) {
    return shortDate.format(new Date(iso));
}

export function formatLongDate(iso: string) {
    return longDate.format(new Date(iso));
}

export function formatDateTime(iso: string) {
    const date = new Date(iso);
    return `${longDate.format(date)} kl. ${clock.format(date)}`;
}

export function formatEventTime(startIso: string, endIso: string) {
    const start = new Date(startIso);
    const end = new Date(endIso);
    if (dayKey.format(start) === dayKey.format(end)) {
        return `${longDate.format(start)} kl. ${clock.format(start)}–${clock.format(end)}`;
    }
    return `${formatDateTime(startIso)} – ${formatDateTime(endIso)}`;
}
