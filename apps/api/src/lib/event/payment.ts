import { schema } from "@leonardo/db";
import type { PaymentFlag } from "@leonardo/db/schema";
import {
    PAYMENT_QUEUE_NAME,
    type QueueJob,
    type WorkerLike,
} from "@leonardo/core/services/queue";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { sendNotification } from "../notification";
import { capturePayment, getPaymentDetails, refundPayment } from "../vipps";
import { DEFAULT_STATUSES as SEAT_HOLDING_STATUSES } from "./access";
import { calculateWaitlistPositions } from "./priority";
import { eventEnforcesStrikes } from "./strikes";

export const DEFAULT_PAYMENT_GRACE_MINUTES = 120;

export const WAITLIST_PROMOTION_GRACE_MINUTES = 12 * 60;

export const PAYMENT_DEADLINE_EXTENSION_MS = 12 * 60 * 1000;

export type PaymentTimerJobData = {
    eventId: string;
    userId: string;
    paymentId: string;
};

type PaidEventLike = {
    id: string;
    title: string;
    slug: string;
    start?: Date | null;
    capacity?: number | null;
    isPaidEvent: boolean;
    priceMinor: number | null;
    enforcesPreviousStrikes: boolean;
    pools: Array<{ groupSlug: string | null; classYear: number | null }>;
    priorityUsers: Array<{ userId: string }>;
};

function eventUrl(slug: string): string {
    return `${env.WEBSITE_URL}/arrangementer/${slug}`;
}

export async function hasPaidForEvent(
    ctx: AppContext,
    eventId: string,
    userId: string,
): Promise<boolean> {
    const paid = await ctx.db.query.eventPayment.findFirst({
        columns: { id: true },
        where: { eventId, userId, status: "paid" },
    });

    return Boolean(paid);
}

export function paymentDeadline(
    graceMinutes: number,
    eventStart: Date | null | undefined,
    now: Date = new Date(),
): Date {
    const deadline = new Date(now.getTime() + graceMinutes * 60 * 1000);

    if (eventStart && eventStart > now && eventStart < deadline) {
        return eventStart;
    }

    return deadline;
}

export async function createPaymentObligation(
    ctx: AppContext,
    event: Pick<PaidEventLike, "id" | "isPaidEvent" | "priceMinor"> & {
        start?: Date | null;
    },
    userId: string,
    options: { graceMinutes?: number } = {},
): Promise<{ id: string } | null> {
    const graceMinutes = options.graceMinutes || DEFAULT_PAYMENT_GRACE_MINUTES;

    if (!event.isPaidEvent || event.priceMinor == null) {
        return null;
    }

    if (await hasPaidForEvent(ctx, event.id, userId)) {
        return null;
    }

    const now = new Date();

    const liveObligation = await ctx.db.query.eventPayment.findFirst({
        columns: { id: true },
        where: {
            eventId: event.id,
            userId,
            status: "pending",
            expiresAt: { gt: now },
        },
    });

    if (liveObligation) {
        return { id: liveObligation.id };
    }

    const expiresAt = paymentDeadline(graceMinutes, event.start, now);
    const delay = Math.max(0, expiresAt.getTime() - now.getTime());

    const [payment] = await ctx.db
        .insert(schema.eventPayment)
        .values({
            eventId: event.id,
            userId,
            amountMinor: event.priceMinor,
            currency: "NOK",
            status: "pending",
            expiresAt,
        })
        .returning();

    if (!payment) {
        throw new Error(
            `Failed to create payment obligation for user ${userId} on event ${event.id}`,
        );
    }

    await ctx.queue
        .getQueue<PaymentTimerJobData>(PAYMENT_QUEUE_NAME)
        .add(
            "payment-expiration",
            { eventId: event.id, userId, paymentId: payment.id },
            { delay },
        );

    return { id: payment.id };
}

export async function createPaymentObligations(
    ctx: AppContext,
    event: Pick<PaidEventLike, "id" | "isPaidEvent" | "priceMinor"> & {
        start?: Date | null;
    },
    userIds: string[],
    options: { graceMinutes?: number } = {},
): Promise<void> {
    if (!event.isPaidEvent || event.priceMinor == null) return;
    if (userIds.length === 0) return;

    const graceMinutes = options.graceMinutes || DEFAULT_PAYMENT_GRACE_MINUTES;
    const now = new Date();

    const existing = await ctx.db.query.eventPayment.findMany({
        columns: { userId: true, status: true, expiresAt: true },
        where: { eventId: event.id, userId: { in: userIds } },
    });

    const covered = new Set(
        existing
            .filter(
                (payment) =>
                    payment.status === "paid" ||
                    (payment.status === "pending" &&
                        payment.expiresAt != null &&
                        payment.expiresAt > now),
            )
            .map((payment) => payment.userId),
    );

    const owing = userIds.filter((userId) => !covered.has(userId));
    if (owing.length === 0) return;

    const expiresAt = paymentDeadline(graceMinutes, event.start, now);
    const delay = Math.max(0, expiresAt.getTime() - now.getTime());

    const payments = await ctx.db
        .insert(schema.eventPayment)
        .values(
            owing.map((userId) => ({
                eventId: event.id,
                userId,
                amountMinor: event.priceMinor as number,
                currency: "NOK",
                status: "pending" as const,
                expiresAt,
            })),
        )
        .returning({
            id: schema.eventPayment.id,
            userId: schema.eventPayment.userId,
        });

    await ctx.queue.getQueue<PaymentTimerJobData>(PAYMENT_QUEUE_NAME).addBulk(
        payments.map((payment) => ({
            name: "payment-expiration",
            data: {
                eventId: event.id,
                userId: payment.userId,
                paymentId: payment.id,
            },
            opts: { delay },
        })),
    );
}

export async function flagPayment(
    ctx: AppContext,
    paymentId: string,
    flag: PaymentFlag,
): Promise<void> {
    try {
        await ctx.db
            .update(schema.eventPayment)
            .set({ flag, flaggedAt: new Date() })
            .where(eq(schema.eventPayment.id, paymentId));
    } catch (error) {
        console.error(`Failed to flag payment ${paymentId} as ${flag}:`, error);
    }
}

export type ReversiblePayment = {
    id: string;
    userId: string;
    amountMinor: number;
    currency: string;
    providerPaymentId: string | null;
};

export async function reverseEventPayment(
    ctx: AppContext,
    options: {
        payment: ReversiblePayment;
        notification?: { title: string; description: string; link: string };
    },
): Promise<number> {
    const { payment } = options;

    if (!payment.providerPaymentId) {
        throw new Error("Payment was never started with the provider");
    }

    const details = await getPaymentDetails(payment.providerPaymentId);
    const { capturedAmount, refundedAmount } = details.aggregate;
    const refundable = capturedAmount.value - refundedAmount.value;

    if (capturedAmount.value <= 0) {
        throw new Error(
            "Betalingen er ikke trukket i Vipps, og kan derfor ikke refunderes.",
        );
    }

    if (refundable <= 0) {
        throw new Error("Betalingen er allerede refundert i sin helhet.");
    }

    await refundPayment({
        reference: payment.providerPaymentId,
        amount: refundable,
        currency: payment.currency,
    });

    await ctx.db
        .update(schema.eventPayment)
        .set({ status: "refunded" })
        .where(eq(schema.eventPayment.id, payment.id));

    if (options.notification) {
        try {
            await sendNotification(
                { userId: payment.userId, ...options.notification },
                ctx,
            );
        } catch (error) {
            console.error(
                `Payment ${payment.id} was refunded, but the member could not be notified:`,
                error,
            );
        }
    }

    return refundable;
}

export async function promoteFromWaitlist(
    ctx: AppContext,
    event: PaidEventLike,
): Promise<boolean> {
    return ctx.db.transaction(async (tx) => {
        await tx
            .select({ id: schema.event.id })
            .from(schema.event)
            .where(eq(schema.event.id, event.id))
            .for("update");
        return promoteFromWaitlistWithLock({ ...ctx, db: tx }, event);
    });
}

async function promoteFromWaitlistWithLock(
    ctx: AppContext,
    event: PaidEventLike,
): Promise<boolean> {
    const capacity = event.capacity ?? null;

    if (capacity !== null) {
        const [taken] = await ctx.db
            .select({ count: sql<number>`count(*)::int` })
            .from(schema.eventRegistration)
            .where(
                and(
                    eq(schema.eventRegistration.eventId, event.id),
                    inArray(
                        schema.eventRegistration.status,
                        SEAT_HOLDING_STATUSES,
                    ),
                ),
            );

        if (Number(taken?.count ?? 0) >= capacity) {
            return false;
        }
    }

    const waitlisted = await ctx.db.query.eventRegistration.findMany({
        where: { eventId: event.id, status: "waitlisted" },
        orderBy: { waitlistPosition: "asc" },
    });

    const promoted = waitlisted[0];
    if (!promoted) {
        return false;
    }

    const [claimed] = await ctx.db
        .update(schema.eventRegistration)
        .set({
            status: "registered",
            waitlistPosition: null,
            promotedFromWaitlistAt: new Date(),
        })
        .where(
            and(
                eq(schema.eventRegistration.eventId, event.id),
                eq(schema.eventRegistration.userId, promoted.userId),
                eq(schema.eventRegistration.status, "waitlisted"),
            ),
        )
        .returning({ userId: schema.eventRegistration.userId });

    if (!claimed) {
        return false;
    }

    const url = eventUrl(event.slug);
    await sendNotification(
        {
            userId: promoted.userId,
            title: `Du har fått plass på ${event.title}!`,
            description: `En plass ble ledig, og du er nå påmeldt ${event.title}.`,
            link: url,
            emailTemplate: {
                name: "RegistrationConfirmedEmail",
                props: {
                    eventName: event.title,
                    eventUrl: url,
                    logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                },
            },
        },
        ctx,
    );

    await createPaymentObligation(ctx, event, promoted.userId, {
        graceMinutes: WAITLIST_PROMOTION_GRACE_MINUTES,
    });

    const positions = await calculateWaitlistPositions(
        event.id,
        event,
        eventEnforcesStrikes(event),
        ctx.db,
    );

    for (const [userId, newPosition] of positions) {
        await ctx.db
            .update(schema.eventRegistration)
            .set({ waitlistPosition: newPosition })
            .where(
                and(
                    eq(schema.eventRegistration.eventId, event.id),
                    eq(schema.eventRegistration.userId, userId),
                ),
            );
    }

    return true;
}

type ProviderVerdict = "paid" | "live" | "dead" | "unknown";

async function reconcileWithProvider(
    ctx: AppContext,
    payment: {
        id: string;
        amountMinor: number;
        currency: string;
        providerPaymentId: string | null;
        receivedPaymentAt: Date | null;
    },
): Promise<ProviderVerdict> {
    if (!payment.providerPaymentId) {
        return "dead";
    }

    let details: Awaited<ReturnType<typeof getPaymentDetails>>;
    try {
        details = await getPaymentDetails(payment.providerPaymentId);
    } catch (error) {
        console.error(
            `Could not reach Vipps for payment ${payment.id} at its deadline:`,
            error,
        );
        return "unknown";
    }

    const { capturedAmount } = details.aggregate;

    if (
        details.state === "AUTHORIZED" &&
        capturedAmount.value < payment.amountMinor
    ) {
        try {
            await capturePayment({
                reference: payment.providerPaymentId,
                amount: payment.amountMinor,
                currency: payment.currency,
            });
        } catch (error) {
            console.error(
                `Failed to capture authorized payment ${payment.id} at its deadline:`,
                error,
            );
            return "unknown";
        }
    }

    if (details.state === "AUTHORIZED" || capturedAmount.value > 0) {
        await ctx.db
            .update(schema.eventPayment)
            .set({
                status: "paid",
                receivedPaymentAt: payment.receivedPaymentAt ?? new Date(),
            })
            .where(eq(schema.eventPayment.id, payment.id));

        return "paid";
    }

    return details.state === "CREATED" ? "live" : "dead";
}

export type PaymentConfirmation = "paid" | "pending" | "failed" | "none";

export async function confirmPaymentForUser(
    ctx: AppContext,
    { eventId, userId }: { eventId: string; userId: string },
): Promise<PaymentConfirmation> {
    const payments = await ctx.db.query.eventPayment.findMany({
        where: { eventId, userId },
    });

    if (payments.some((payment) => payment.status === "paid")) return "paid";

    const started = payments.find(
        (payment) => payment.status === "pending" && payment.providerPaymentId,
    );
    if (!started) return "none";

    const verdict = await reconcileWithProvider(ctx, started);

    switch (verdict) {
        case "paid":
            return "paid";
        case "dead":
            return "failed";
        case "live":
        case "unknown":
            return "pending";
    }
}

async function grantDeadlineExtension(
    ctx: AppContext,
    data: PaymentTimerJobData,
    payment: { id: string; deadlineExtendedAt: Date | null },
): Promise<boolean> {
    if (payment.deadlineExtendedAt) {
        return false;
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + PAYMENT_DEADLINE_EXTENSION_MS);

    const [claimed] = await ctx.db
        .update(schema.eventPayment)
        .set({ deadlineExtendedAt: now, expiresAt })
        .where(
            and(
                eq(schema.eventPayment.id, payment.id),
                isNull(schema.eventPayment.deadlineExtendedAt),
            ),
        )
        .returning({ id: schema.eventPayment.id });

    if (!claimed) {
        return false;
    }

    await ctx.queue
        .getQueue<PaymentTimerJobData>(PAYMENT_QUEUE_NAME)
        .add("payment-expiration", data, {
            delay: PAYMENT_DEADLINE_EXTENSION_MS,
        });

    return true;
}

export async function handlePaymentExpiration(
    ctx: AppContext,
    data: PaymentTimerJobData,
): Promise<void> {
    const { eventId, userId, paymentId } = data;

    const payment = await ctx.db.query.eventPayment.findFirst({
        where: { id: paymentId },
    });

    if (
        !payment ||
        payment.status === "paid" ||
        payment.status === "refunded"
    ) {
        return;
    }

    if (await hasPaidForEvent(ctx, eventId, userId)) {
        if (payment.status === "pending") {
            await ctx.db
                .update(schema.eventPayment)
                .set({ status: "failed" })
                .where(eq(schema.eventPayment.id, paymentId));
        }
        return;
    }

    const registration = await ctx.db.query.eventRegistration.findFirst({
        where: { eventId, userId },
    });

    if (!registration || registration.status !== "registered") {
        if (payment.status === "pending") {
            await ctx.db
                .update(schema.eventPayment)
                .set({ status: "failed" })
                .where(eq(schema.eventPayment.id, paymentId));
        }
        return;
    }

    const successor = await ctx.db.query.eventPayment.findFirst({
        columns: { id: true },
        where: {
            eventId,
            userId,
            status: "pending",
            id: { ne: paymentId },
            createdAt: { gt: payment.createdAt },
            expiresAt: { gt: new Date() },
        },
    });

    if (successor) {
        if (payment.status === "pending") {
            await ctx.db
                .update(schema.eventPayment)
                .set({ status: "failed" })
                .where(eq(schema.eventPayment.id, paymentId));
        }
        return;
    }

    const attempts = await ctx.db.query.eventPayment.findMany({
        where: { eventId, userId, status: "pending" },
    });

    let verdict: ProviderVerdict = "dead";
    for (const attempt of attempts) {
        const attemptVerdict = await reconcileWithProvider(ctx, attempt);

        if (attemptVerdict === "paid") {
            verdict = "paid";
            break;
        }
        if (attemptVerdict === "live") {
            verdict = "live";
        } else if (attemptVerdict === "unknown" && verdict !== "live") {
            verdict = "unknown";
        }
    }

    if (verdict === "paid") {
        return;
    }

    if (verdict === "live" || verdict === "unknown") {
        const extended = await grantDeadlineExtension(ctx, data, payment);

        if (verdict === "unknown") {
            await flagPayment(ctx, paymentId, "provider_unreachable");
        }

        if (extended) {
            return;
        }
    }

    await ctx.db.transaction(async (tx) => {
        const txCtx = { ...ctx, db: tx };
        await tx
            .select({ id: schema.event.id })
            .from(schema.event)
            .where(eq(schema.event.id, eventId))
            .for("update");

        const [claimed] = await tx
            .update(schema.eventRegistration)
            .set({ status: "cancelled", waitlistPosition: null })
            .where(
                and(
                    eq(schema.eventRegistration.eventId, eventId),
                    eq(schema.eventRegistration.userId, userId),
                    eq(schema.eventRegistration.status, "registered"),
                ),
            )
            .returning({ userId: schema.eventRegistration.userId });

        if (!claimed) {
            return;
        }

        await tx
            .update(schema.eventPayment)
            .set({ status: "failed" })
            .where(
                and(
                    eq(schema.eventPayment.eventId, eventId),
                    eq(schema.eventPayment.userId, userId),
                    eq(schema.eventPayment.status, "pending"),
                ),
            );

        const event = await tx.query.event.findFirst({
            where: { id: eventId },
            with: {
                pools: true,
                priorityUsers: true,
            },
        });

        if (!event) {
            return;
        }

        await sendNotification(
            {
                userId,
                title: `Din plass på ${event.title} ble kansellert`,
                description: `Du fullførte ikke betalingen for ${event.title} innen fristen, og plassen din har blitt gitt videre. Du kan melde deg på på nytt.`,
                link: eventUrl(event.slug),
            },
            txCtx,
        );

        await promoteFromWaitlist(txCtx, event);
    });
}

export function startPaymentTimerWorker(ctx: AppContext): WorkerLike {
    const worker = ctx.queue.createWorker<PaymentTimerJobData, void>(
        PAYMENT_QUEUE_NAME,
        async (job: QueueJob<PaymentTimerJobData>) => {
            await handlePaymentExpiration(ctx, job.data);
        },
    );

    worker.on("failed", (job, err) => {
        console.error(`❌ Payment timer job ${job?.id} failed:`, err);
    });

    worker.on("error", (err) => {
        console.error("Payment timer worker error:", err);
    });

    return worker;
}
