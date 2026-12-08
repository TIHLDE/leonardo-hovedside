import { schema } from "@leonardo/db";
import { and, eq, isNull } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { sendNotification } from "../notification";

export const PAYMENT_REVIEW_LOOKBACK_DAYS = 14;

const DAY_MS = 24 * 60 * 60 * 1000;

type PaymentWithoutSpot = {
    userId: string;
    name: string;
    registrationStatus: string;
};

export async function notifyOrganizersOfPaymentsWithoutSpot(
    eventId: string,
    ctx: AppContext,
): Promise<number | null> {
    const [claimed] = await ctx.db
        .update(schema.event)
        .set({ paymentReviewNotifiedAt: new Date() })
        .where(
            and(
                eq(schema.event.id, eventId),
                isNull(schema.event.paymentReviewNotifiedAt),
            ),
        )
        .returning({
            id: schema.event.id,
            title: schema.event.title,
            slug: schema.event.slug,
            organizerGroupSlug: schema.event.organizerGroupSlug,
            createdByUserId: schema.event.createdByUserId,
        });

    if (!claimed) return null;

    const payments = await ctx.db.query.eventPayment.findMany({
        columns: { userId: true },
        where: { eventId, status: "paid" },
    });

    if (payments.length === 0) return 0;

    const registrations = await ctx.db.query.eventRegistration.findMany({
        columns: { userId: true, status: true },
        where: { eventId },
        with: { user: { columns: { name: true } } },
    });

    const registrationByUserId = new Map(
        registrations.map((r) => [r.userId, r]),
    );

    const stranded: PaymentWithoutSpot[] = [];
    for (const { userId } of payments) {
        const registration = registrationByUserId.get(userId);

        if (
            registration?.status === "registered" ||
            registration?.status === "attended"
        ) {
            continue;
        }

        stranded.push({
            userId,
            name: registration?.user?.name ?? "Ukjent bruker",
            registrationStatus: registration?.status ?? "ingen påmelding",
        });
    }

    if (stranded.length === 0) return 0;

    const recipients = await findOrganizerRecipients(ctx, claimed);

    if (recipients.length === 0) {
        console.warn(
            `Event ${eventId} has ${stranded.length} payment(s) without a spot, but no organiser to notify.`,
        );
        return 0;
    }

    const names = stranded.map((s) => s.name).join(", ");
    const description =
        stranded.length === 1
            ? `${names} har betalt for ${claimed.title} uten å ha plass. Vurder om betalingen skal refunderes.`
            : `${stranded.length} personer har betalt for ${claimed.title} uten å ha plass: ${names}. Vurder om betalingene skal refunderes.`;

    let notified = 0;
    for (const userId of recipients) {
        try {
            await sendNotification(
                {
                    userId,
                    title: `Betalinger uten plass på ${claimed.title}`,
                    description,
                    link: `${env.WEBSITE_URL}/admin/arrangementer/${claimed.id}`,
                },
                ctx,
            );
            notified += 1;
        } catch (error) {
            console.error(
                `Error notifying organiser ${userId} about payments without a spot on event ${eventId}:`,
                error,
            );
        }
    }

    return notified;
}

async function findOrganizerRecipients(
    ctx: AppContext,
    event: {
        organizerGroupSlug: string | null;
        createdByUserId: string | null;
    },
): Promise<string[]> {
    if (event.organizerGroupSlug) {
        const leaders = await ctx.db.query.groupMembership.findMany({
            columns: { userId: true },
            where: { groupSlug: event.organizerGroupSlug, role: "leader" },
        });

        if (leaders.length > 0) {
            return leaders.map((l) => l.userId);
        }
    }

    return event.createdByUserId ? [event.createdByUserId] : [];
}

export async function reviewPaymentsForStartedEvents(
    ctx: AppContext,
): Promise<void> {
    const now = new Date();
    const lookback = new Date(
        now.getTime() - PAYMENT_REVIEW_LOOKBACK_DAYS * DAY_MS,
    );

    const started = await ctx.db.query.event.findMany({
        columns: { id: true },
        where: {
            isPaidEvent: true,
            paymentReviewNotifiedAt: { isNull: true },
            start: { lte: now, gt: lookback },
        },
    });

    for (const event of started) {
        try {
            await notifyOrganizersOfPaymentsWithoutSpot(event.id, ctx);
        } catch (error) {
            console.error(
                `Error reviewing payments for event ${event.id}:`,
                error,
            );
        }
    }
}
