const NORWEGIAN_TRANSLITERATIONS: Record<string, string> = {
    ø: "o",
    Ø: "o",
    æ: "ae",
    Æ: "ae",
    å: "a",
    Å: "a",
};

export const slugifyText = (text: string): string =>
    text
        .replace(/[øØæÆåÅ]/g, (c) => NORWEGIAN_TRANSLITERATIONS[c] ?? c)
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\p{M}]/gu, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .replace(/-{2,}/g, "-");

const EVENT_TIMEZONE = "Europe/Oslo";

const OSLO_DATE_FORMAT = new Intl.DateTimeFormat("en-CA", {
    timeZone: EVENT_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
});

const eventDate = (date: Date): string => OSLO_DATE_FORMAT.format(date);

export const buildEventSlugBase = (title: string, startDate: Date): string => {
    const stem = slugifyText(title) || "event";
    return `${stem}-${eventDate(startDate)}`;
};
