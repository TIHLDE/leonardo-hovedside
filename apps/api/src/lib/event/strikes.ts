import { sumBy } from "es-toolkit";
import type { DbRelations } from "@leonardo/db";
import { schema } from "@leonardo/db";
import { and, eq, gte, inArray, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export const STRIKE_ACTIVE_DAYS = 20;

const DAY_MS = 24 * 60 * 60 * 1000;

function getFreezePeriods(
    fromYear: number,
    toYear: number,
): Array<[number, number]> {
    const periods: Array<[number, number]> = [];
    for (let y = fromYear - 1; y <= toYear + 1; y++) {
        periods.push([Date.UTC(y, 4, 10), Date.UTC(y, 7, 16)]);
        periods.push([Date.UTC(y, 10, 29), Date.UTC(y + 1, 0, 10)]);
    }
    return periods;
}

function frozenMsBetween(fromMs: number, toMs: number): number {
    if (toMs <= fromMs) return 0;
    const fromYear = new Date(fromMs).getUTCFullYear();
    const toYear = new Date(toMs).getUTCFullYear();
    let frozen = 0;
    for (const [start, end] of getFreezePeriods(fromYear, toYear)) {
        const overlapStart = Math.max(fromMs, start);
        const overlapEnd = Math.min(toMs, end);
        if (overlapEnd > overlapStart) {
            frozen += overlapEnd - overlapStart;
        }
    }
    return frozen;
}

export function getStrikeActiveCutoff(now: Date = new Date()): Date {
    const activeMs = STRIKE_ACTIVE_DAYS * DAY_MS;
    const nowMs = now.getTime();
    let cutoff = nowMs - activeMs;
    for (let i = 0; i < 12; i++) {
        const next = nowMs - activeMs - frozenMsBetween(cutoff, nowMs);
        if (next === cutoff) {
            break;
        }
        cutoff = next;
    }
    return new Date(cutoff);
}

export async function getUserStrikeCount(
    userId: string,
    db: NodePgDatabase<DbRelations>,
): Promise<number> {
    const rows = await db
        .select({ count: schema.eventStrike.count })
        .from(schema.eventStrike)
        .where(
            and(
                eq(schema.eventStrike.userId, userId),
                gte(schema.eventStrike.createdAt, getStrikeActiveCutoff()),
            ),
        );

    return sumBy(rows, (row) => row.count);
}

export async function getStrikeCountsForUsers(
    userIds: string[],
    db: NodePgDatabase<DbRelations>,
): Promise<Map<string, number>> {
    if (userIds.length === 0) return new Map();

    const rows = await db
        .select({
            userId: schema.eventStrike.userId,
            count: sql<number>`sum(${schema.eventStrike.count})::int`,
        })
        .from(schema.eventStrike)
        .where(
            and(
                inArray(schema.eventStrike.userId, userIds),
                gte(schema.eventStrike.createdAt, getStrikeActiveCutoff()),
            ),
        )
        .groupBy(schema.eventStrike.userId);

    return new Map(rows.map((row) => [row.userId, row.count]));
}

export function wasPromotedAfterStart(
    promotedFromWaitlistAt: Date | null,
    eventStart: Date,
): boolean {
    return (
        promotedFromWaitlistAt != null && promotedFromWaitlistAt >= eventStart
    );
}

export async function issueStrike(
    db: NodePgDatabase<DbRelations>,
    input: {
        eventId: string;
        userId: string;
        count: number;
        reason: string;
    },
): Promise<boolean> {
    const existing = await db
        .select({ id: schema.eventStrike.id })
        .from(schema.eventStrike)
        .where(
            and(
                eq(schema.eventStrike.userId, input.userId),
                eq(schema.eventStrike.eventId, input.eventId),
            ),
        )
        .limit(1);

    if (existing.length > 0) {
        return false;
    }

    await db.insert(schema.eventStrike).values({
        eventId: input.eventId,
        userId: input.userId,
        count: input.count,
        reason: input.reason,
    });

    return true;
}

export function eventEnforcesStrikes(event: {
    enforcesPreviousStrikes: boolean;
    isPaidEvent: boolean;
}): boolean {
    return event.enforcesPreviousStrikes && !event.isPaidEvent;
}

interface CanRegisterResult {
    allowed: boolean;
    reason?: string;
}

export function canRegisterBasedOnStrikes(
    strikeCount: number,
    registrationStart: Date | null,
    pendingCreatedAt: Date,
    eventEnforcesStrikes = true,
): CanRegisterResult {
    if (!eventEnforcesStrikes || strikeCount === 0 || !registrationStart) {
        return { allowed: true };
    }

    const hoursToWait = strikeCount === 1 ? 3 : 12;
    const registrationStartDate = new Date(registrationStart);
    const pendingCreatedAtDate = new Date(pendingCreatedAt);
    const allowedTime = new Date(
        registrationStartDate.getTime() + hoursToWait * 60 * 60 * 1000,
    );

    if (pendingCreatedAtDate < allowedTime) {
        return {
            allowed: false,
            reason: `Du har ${strikeCount} prikk${strikeCount > 1 ? "er" : ""} og må vente ${hoursToWait} timer etter påmeldingsstart før du kan melde deg på.`,
        };
    }

    return { allowed: true };
}
