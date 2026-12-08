export type ICalEvent = {
    uid: string;
    start: Date;
    end: Date;
    updatedAt?: Date;
    summary: string;
    description?: string | null;
    location?: string | null;
    url?: string | null;
    status?: "CONFIRMED" | "TENTATIVE" | "CANCELLED";
};

export type ICalCalendar = {
    name: string;
    productId: string;
    events: ICalEvent[];
};

function escapeText(value: string): string {
    return value
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r\n|\n|\r/g, "\\n");
}

function formatDate(date: Date): string {
    return `${date.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
}

function foldLine(line: string): string {
    const encoder = new TextEncoder();
    if (encoder.encode(line).length <= 75) return line;

    const parts: string[] = [];
    let current = "";
    let currentBytes = 0;
    let limit = 75;

    for (const char of line) {
        const size = encoder.encode(char).length;
        if (currentBytes + size > limit) {
            parts.push(current);
            current = "";
            currentBytes = 0;
            limit = 74;
        }
        current += char;
        currentBytes += size;
    }
    parts.push(current);

    return parts.join("\r\n ");
}

export function buildICalendar(calendar: ICalCalendar): string {
    const lines: string[] = [
        "BEGIN:VCALENDAR",
        "VERSION:2.0",
        `PRODID:-//${calendar.productId}//Leonardo//NO`,
        "CALSCALE:GREGORIAN",
        "METHOD:PUBLISH",
        `X-WR-CALNAME:${escapeText(calendar.name)}`,
        "X-WR-TIMEZONE:Europe/Oslo",
        "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
        "X-PUBLISHED-TTL:PT1H",
    ];

    for (const event of calendar.events) {
        lines.push(
            "BEGIN:VEVENT",
            `UID:${event.uid}`,
            `DTSTAMP:${formatDate(event.updatedAt ?? new Date())}`,
            `DTSTART:${formatDate(event.start)}`,
            `DTEND:${formatDate(event.end)}`,
            `SUMMARY:${escapeText(event.summary)}`,
        );

        if (event.description) {
            lines.push(`DESCRIPTION:${escapeText(event.description)}`);
        }
        if (event.location) {
            lines.push(`LOCATION:${escapeText(event.location)}`);
        }
        if (event.url) {
            lines.push(`URL:${escapeText(event.url)}`);
        }
        if (event.status) {
            lines.push(`STATUS:${event.status}`);
        }
        if (event.updatedAt) {
            lines.push(`LAST-MODIFIED:${formatDate(event.updatedAt)}`);
        }

        lines.push("END:VEVENT");
    }

    lines.push("END:VCALENDAR");

    return `${lines.map(foldLine).join("\r\n")}\r\n`;
}
