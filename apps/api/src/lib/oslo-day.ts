import { toDate } from "date-fns-tz";

export const OSLO_TIME_ZONE = "Europe/Oslo";

const OSLO_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
    timeZone: OSLO_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

export function isoDateInOslo(now: Date = new Date()): string {
    return OSLO_DATE_FORMAT.format(now);
}

export function startOfTodayInOslo(now: Date = new Date()): Date {
    return toDate(`${isoDateInOslo(now)}T00:00:00`, {
        timeZone: OSLO_TIME_ZONE,
    });
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function osloFormatter(
    options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
    const key = JSON.stringify(options);
    let formatter = formatterCache.get(key);
    if (!formatter) {
        formatter = new Intl.DateTimeFormat("nb-NO", {
            ...options,
            timeZone: OSLO_TIME_ZONE,
        });
        formatterCache.set(key, formatter);
    }
    return formatter;
}

export function formatOsloDate(
    value: Date,
    options: Intl.DateTimeFormatOptions = {},
): string {
    return osloFormatter(options).format(value);
}

export function formatOsloDateTime(
    value: Date,
    options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "numeric",
        day: "numeric",
        hour: "numeric",
        minute: "numeric",
        second: "numeric",
    },
): string {
    return osloFormatter(options).format(value);
}
