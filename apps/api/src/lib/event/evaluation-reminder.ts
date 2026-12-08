import { schema } from "@leonardo/db";
import { and, eq, gt, isNull, lt } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { EVALUATION_BLOCK_DAYS } from "../form/evaluation";
import { sendNotification } from "../notification";

const DAY_MS = 24 * 60 * 60 * 1000;

export const EVALUATION_REMINDER_LOOKBACK_DAYS = EVALUATION_BLOCK_DAYS;

export async function sendEvaluationReminders(
    eventId: string,
    ctx: AppContext,
): Promise<number> {
    const eventForm = await ctx.db.query.formEventForm.findFirst({
        columns: { formId: true },
        where: { eventId, type: "evaluation" },
    });

    if (!eventForm) return 0;

    const event = await ctx.db.query.event.findFirst({
        columns: { title: true },
        where: { id: eventId },
    });

    if (!event) return 0;

    const attendees = await ctx.db.query.eventRegistration.findMany({
        columns: { userId: true },
        where: {
            eventId,
            status: "attended",
            evaluationReminderSentAt: { isNull: true },
        },
    });

    const link = `/sporreskjema/${eventForm.formId}`;
    const formUrl = `${env.WEBSITE_URL}${link}`;

    let notified = 0;
    for (const { userId } of attendees) {
        const [claimed] = await ctx.db
            .update(schema.eventRegistration)
            .set({ evaluationReminderSentAt: new Date() })
            .where(
                and(
                    eq(schema.eventRegistration.eventId, eventId),
                    eq(schema.eventRegistration.userId, userId),
                    isNull(schema.eventRegistration.evaluationReminderSentAt),
                ),
            )
            .returning({ userId: schema.eventRegistration.userId });

        if (!claimed) continue;

        const answered = await ctx.db.query.formSubmission.findFirst({
            columns: { id: true },
            where: { formId: eventForm.formId, userId },
        });

        if (answered) continue;

        try {
            await sendNotification(
                {
                    userId,
                    title: "Svar på evalueringen",
                    description: `Du var på ${event.title}. Svar på evalueringen — den må være besvart før du kan melde deg på flere arrangementer.`,
                    link,
                    emailTemplate: {
                        name: "EventEvaluationEmail",
                        props: {
                            eventName: event.title,
                            formUrl,
                            logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                        },
                    },
                },
                ctx,
            );
            notified += 1;
        } catch (error) {
            console.error(
                `Error sending evaluation reminder to user ${userId} for event ${eventId}:`,
                error,
            );
        }
    }

    return notified;
}

export async function sendEvaluationRemindersForEndedEvents(
    ctx: AppContext,
): Promise<void> {
    const now = new Date();
    const lookbackCutoff = new Date(
        now.getTime() - EVALUATION_REMINDER_LOOKBACK_DAYS * DAY_MS,
    );

    const endedEvents = await ctx.db
        .selectDistinct({ id: schema.event.id })
        .from(schema.event)
        .innerJoin(
            schema.formEventForm,
            eq(schema.formEventForm.eventId, schema.event.id),
        )
        .where(
            and(
                eq(schema.formEventForm.type, "evaluation"),
                lt(schema.event.end, now),
                gt(schema.event.end, lookbackCutoff),
            ),
        );

    for (const event of endedEvents) {
        try {
            await sendEvaluationReminders(event.id, ctx);
        } catch (error) {
            console.error(
                `Error sending evaluation reminders for event ${event.id}:`,
                error,
            );
        }
    }
}
