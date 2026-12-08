import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { issueStrike, wasPromotedAfterStart } from "./strikes";

export const NO_SHOW_STRIKE_COUNT = 2;

export const NO_SHOW_LOOKBACK_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

const NO_SHOW_REASON = "Møtte ikke opp på arrangementet";

export async function processEventNoShows(
    eventId: string,
    ctx: AppContext,
): Promise<{ processed: boolean; struck: number }> {
    return ctx.db.transaction(async (tx) => {
        const event = await tx.query.event.findFirst({
            columns: { isPaidEvent: true, start: true },
            where: { id: eventId },
        });

        if (event?.isPaidEvent) {
            return { processed: false, struck: 0 };
        }

        const registrations = await tx.query.eventRegistration.findMany({
            columns: {
                userId: true,
                status: true,
                promotedFromWaitlistAt: true,
            },
            where: { eventId },
        });

        const someoneCheckedIn = registrations.some(
            (r) => r.status === "attended",
        );

        if (!someoneCheckedIn) {
            return { processed: false, struck: 0 };
        }

        const noShows = registrations.filter(
            (r) => r.status === "registered" || r.status === "no_show",
        );

        let struck = 0;
        for (const reg of noShows) {
            if (reg.status === "registered") {
                await tx
                    .update(schema.eventRegistration)
                    .set({ status: "no_show" })
                    .where(
                        and(
                            eq(schema.eventRegistration.userId, reg.userId),
                            eq(schema.eventRegistration.eventId, eventId),
                        ),
                    );
            }

            if (
                event &&
                wasPromotedAfterStart(reg.promotedFromWaitlistAt, event.start)
            ) {
                continue;
            }

            const created = await issueStrike(tx, {
                eventId,
                userId: reg.userId,
                count: NO_SHOW_STRIKE_COUNT,
                reason: NO_SHOW_REASON,
            });
            if (created) {
                struck += 1;
            }
        }

        await tx
            .update(schema.event)
            .set({ noShowProcessedAt: new Date() })
            .where(eq(schema.event.id, eventId));

        return { processed: true, struck };
    });
}

export async function processNoShowStrikesForEndedEvents(
    ctx: AppContext,
): Promise<void> {
    const now = new Date();
    const lookbackCutoff = new Date(
        now.getTime() - NO_SHOW_LOOKBACK_DAYS * DAY_MS,
    );

    const endedEvents = await ctx.db.query.event.findMany({
        columns: { id: true },
        where: {
            canCauseStrikes: true,
            isPaidEvent: false,
            noShowProcessedAt: { isNull: true },
            end: { lt: now, gt: lookbackCutoff },
        },
    });

    for (const event of endedEvents) {
        try {
            await processEventNoShows(event.id, ctx);
        } catch (error) {
            console.error(
                `Error processing no-show strikes for event ${event.id}:`,
                error,
            );
        }
    }
}
