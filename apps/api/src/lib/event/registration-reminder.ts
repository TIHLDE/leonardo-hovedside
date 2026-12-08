import { schema } from "@leonardo/db";
import { and, eq, isNull } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { sendNotification } from "../notification";
import { formatOsloDate, formatOsloDateTime } from "../oslo-day";

export const REGISTRATION_REMINDER_LEAD_MS = 60 * 60 * 1000;

export function formatRegistrationStart(date: Date): string {
    const day = formatOsloDate(date, { day: "numeric", month: "long" });
    const time = formatOsloDateTime(date, {
        hour: "2-digit",
        minute: "2-digit",
    });

    return `${day} kl. ${time}`;
}

export async function sendRegistrationOpeningReminder(
    eventId: string,
    ctx: AppContext,
): Promise<number | null> {
    const [claimed] = await ctx.db
        .update(schema.event)
        .set({ registrationReminderSentAt: new Date() })
        .where(
            and(
                eq(schema.event.id, eventId),
                isNull(schema.event.registrationReminderSentAt),
            ),
        )
        .returning({
            id: schema.event.id,
            title: schema.event.title,
            slug: schema.event.slug,
            registrationStart: schema.event.registrationStart,
        });

    if (!claimed?.registrationStart) return null;

    const favorites = await ctx.db.query.eventFavorite.findMany({
        columns: { userId: true },
        where: { eventId },
    });

    const link = `/arrangementer/${claimed.slug}`;
    const eventUrl = `${env.WEBSITE_URL}${link}`;
    const opensAt = formatRegistrationStart(claimed.registrationStart);

    let notified = 0;
    for (const { userId } of favorites) {
        try {
            await sendNotification(
                {
                    userId,
                    title: "Påmeldingen åpner snart",
                    description: `Påmeldingen til ${claimed.title} åpner ${opensAt}.`,
                    link,
                    emailTemplate: {
                        name: "RegistrationOpeningEmail",
                        props: {
                            eventName: claimed.title,
                            eventUrl,
                            registrationStart: opensAt,
                            logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                        },
                    },
                },
                ctx,
            );
            notified += 1;
        } catch (error) {
            console.error(
                `Error sending registration reminder to user ${userId} for event ${eventId}:`,
                error,
            );
        }
    }

    return notified;
}

export async function sendUpcomingRegistrationReminders(
    ctx: AppContext,
): Promise<void> {
    const now = new Date();
    const cutoff = new Date(now.getTime() + REGISTRATION_REMINDER_LEAD_MS);

    const upcoming = await ctx.db.query.event.findMany({
        columns: { id: true },
        where: {
            requiresSigningUp: true,
            isRegistrationClosed: false,
            registrationReminderSentAt: { isNull: true },
            registrationStart: { isNotNull: true, gt: now, lte: cutoff },
        },
    });

    for (const event of upcoming) {
        try {
            await sendRegistrationOpeningReminder(event.id, ctx);
        } catch (error) {
            console.error(
                `Error sending registration reminders for event ${event.id}:`,
                error,
            );
        }
    }
}
