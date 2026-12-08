import { randomBytes } from "node:crypto";
import { env } from "@leonardo/core/env";
import { schema } from "@leonardo/db";
import type { AppContext } from "~/lib/ctx";

function generateToken(): string {
    return randomBytes(32).toString("base64url");
}

export function calendarFeedUrl(token: string): string {
    return `${env.ROOT_URL}/api/event/calendar/${token}/events.ics`;
}

export async function getOrCreateCalendarToken(
    userId: string,
    ctx: AppContext,
): Promise<string> {
    const { db } = ctx;

    const existing = await db.query.userCalendarToken.findFirst({
        where: { userId },
        columns: { token: true },
    });

    if (existing) return existing.token;

    const token = generateToken();

    const [row] = await db
        .insert(schema.userCalendarToken)
        .values({ userId, token })
        .onConflictDoNothing()
        .returning({ token: schema.userCalendarToken.token });

    if (row) return row.token;

    const stored = await db.query.userCalendarToken.findFirst({
        where: { userId },
        columns: { token: true },
    });

    return stored?.token ?? token;
}

export async function regenerateCalendarToken(
    userId: string,
    ctx: AppContext,
): Promise<string> {
    const { db } = ctx;
    const token = generateToken();

    await db
        .insert(schema.userCalendarToken)
        .values({ userId, token })
        .onConflictDoUpdate({
            target: schema.userCalendarToken.userId,
            set: { token, updatedAt: new Date() },
        });

    return token;
}
