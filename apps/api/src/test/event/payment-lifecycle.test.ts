import { delay } from "es-toolkit";
import { PAYMENT_QUEUE_NAME } from "@leonardo/core/services/queue";
import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { describe, expect, it, vi } from "vitest";
import type { PaymentTimerJobData } from "~/lib/event/payment";
import {
    DEFAULT_PAYMENT_GRACE_MINUTES,
    handlePaymentExpiration,
    paymentDeadline,
    promoteFromWaitlist,
    WAITLIST_PROMOTION_GRACE_MINUTES,
} from "~/lib/event/payment";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import * as vipps from "~/lib/vipps";
import type { IntegrationTestContext } from "~/test/config/integration";
import { integrationTest } from "~/test/config/integration";

vi.mock("~/lib/vipps", () => ({
    refundPayment: vi.fn().mockResolvedValue(undefined),
    capturePayment: vi.fn().mockResolvedValue(undefined),
    createPayment: vi.fn(),
    getPaymentDetails: vi.fn(),
    setupWebhooks: vi.fn(),
    verifyVippsWebhookRequest: vi.fn(),
}));

const GRACE_MINUTES = DEFAULT_PAYMENT_GRACE_MINUTES;

async function getPaymentTimerJobs(ctx: {
    queue: {
        getQueue: (name: "payment") => { getJobs: () => Promise<unknown[]> };
    };
}) {
    return (await ctx.queue.getQueue(PAYMENT_QUEUE_NAME).getJobs()) as Array<{
        name: string;
        data: PaymentTimerJobData;
        delay?: number;
    }>;
}

describe("Paid event payment lifecycle", () => {
    describe("Hull A — obligation + timer on registration", () => {
        integrationTest(
            "creates a pending payment and schedules the countdown timer",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 10,
                    isPaidEvent: true,
                    priceMinor: 10000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);

                const before = Date.now();
                await resolveRegistrationsForEvent(event.id, ctx);
                const after = Date.now();

                const registration =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: user.id },
                    });
                expect(registration?.status).toBe("registered");

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(payment).toBeDefined();
                expect(payment?.status).toBe("pending");
                expect(payment?.amountMinor).toBe(10000);
                expect(payment?.providerPaymentId).toBeNull();

                const expiresAt = payment?.expiresAt?.getTime() ?? 0;
                expect(expiresAt).toBeGreaterThanOrEqual(
                    before + GRACE_MINUTES * 60 * 1000,
                );
                expect(expiresAt).toBeLessThanOrEqual(
                    after + GRACE_MINUTES * 60 * 1000 + 1000,
                );

                const jobs = await getPaymentTimerJobs(ctx);
                expect(jobs).toHaveLength(1);
                expect(jobs[0]?.name).toBe("payment-expiration");
                expect(jobs[0]?.data.paymentId).toBe(payment?.id);
                expect(jobs[0]?.data.userId).toBe(user.id);
                expect(jobs[0]?.delay).toBe(GRACE_MINUTES * 60 * 1000);
            },
            500_000,
        );

        integrationTest(
            "does not create an obligation for a free event",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 10,
                    isPaidEvent: false,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payments = await ctx.db.query.eventPayment.findMany({
                    where: { eventId: event.id },
                });
                expect(payments).toHaveLength(0);

                const jobs = await getPaymentTimerJobs(ctx);
                expect(jobs).toHaveLength(0);
            },
            500_000,
        );
    });

    describe("Timer expiry — reclaim unpaid spot", () => {
        integrationTest(
            "cancels the unpaid user and promotes the waitlist",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user1 = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user1.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                await delay(10);

                const user2Data = await ctx.auth.api.createUser({
                    body: {
                        email: "waitlisted@test.com",
                        name: "Waitlisted User",
                        password: "test123!",
                    },
                });
                const user2 = user2Data.user;
                await ctx.utils.createPendingRegistration(event.id, user2.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment1 = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user1.id },
                });
                expect(payment1?.status).toBe("pending");

                const waitReg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user2.id },
                });
                expect(waitReg?.status).toBe("waitlisted");

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user1.id,
                    paymentId: payment1?.id ?? "",
                });

                const reg1 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user1.id },
                });
                expect(reg1?.status).toBe("cancelled");

                const failedPayment = await ctx.db.query.eventPayment.findFirst(
                    {
                        where: { id: payment1?.id ?? "" },
                    },
                );
                expect(failedPayment?.status).toBe("failed");

                const reg2 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user2.id },
                });
                expect(reg2?.status).toBe("registered");
                expect(reg2?.waitlistPosition).toBeNull();

                const payment2 = await ctx.db.query.eventPayment.findFirst({
                    where: {
                        eventId: event.id,
                        userId: user2.id,
                        status: "pending",
                    },
                });
                expect(payment2).toBeDefined();
            },
            500_000,
        );

        integrationTest(
            "keeps the spot when the user has already paid",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });

                await ctx.db
                    .update(schema.eventPayment)
                    .set({ status: "paid", receivedPaymentAt: new Date() })
                    .where(eq(schema.eventPayment.id, payment?.id ?? ""));

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: payment?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");
            },
            500_000,
        );
    });

    describe("Fortrengning — betalingen står", () => {
        integrationTest(
            "keeps the payment when a prioritized user takes the spot",
            async ({ ctx }) => {
                const refundMock = vi.mocked(vipps.refundPayment);
                refundMock.mockClear();

                await ctx.utils.setupEventCategories();
                await ctx.utils.setupGroups();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 7500,
                });

                await ctx.db.insert(schema.eventPriorityPool).values({
                    eventId: event.id,
                    groupSlug: "webba",
                    classYear: null,
                });

                const nonPrioritized = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(
                    event.id,
                    nonPrioritized.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const paidPayment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: nonPrioritized.id },
                });
                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        status: "paid",
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-123",
                        receivedPaymentAt: new Date(),
                    })
                    .where(eq(schema.eventPayment.id, paidPayment?.id ?? ""));

                await delay(10);

                const prioritizedData = await ctx.auth.api.createUser({
                    body: {
                        email: "prioritized@test.com",
                        name: "Prioritized User",
                        password: "test123!",
                    },
                });
                await ctx.db.insert(schema.groupMembership).values({
                    userId: prioritizedData.user.id,
                    groupSlug: "webba",
                    role: "member",
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    prioritizedData.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const priorityReg =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: {
                            eventId: event.id,
                            userId: prioritizedData.user.id,
                        },
                    });
                expect(priorityReg?.status).toBe("registered");

                const swappedReg =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: nonPrioritized.id },
                    });
                expect(swappedReg?.status).toBe("waitlisted");

                expect(refundMock).not.toHaveBeenCalled();

                const untouched = await ctx.db.query.eventPayment.findFirst({
                    where: { id: paidPayment?.id ?? "" },
                });
                expect(untouched?.status).toBe("paid");
            },
            500_000,
        );

        integrationTest(
            "gives a promoted, already-paid member no new deadline",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 7500,
                });

                const paidUser = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(
                    event.id,
                    paidUser.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: paidUser.id },
                });
                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        status: "paid",
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-promote",
                        receivedPaymentAt: new Date(),
                    })
                    .where(eq(schema.eventPayment.id, payment?.id ?? ""));

                await ctx.db
                    .update(schema.eventRegistration)
                    .set({ status: "waitlisted", waitlistPosition: 1 })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, event.id),
                            eq(schema.eventRegistration.userId, paidUser.id),
                        ),
                    );

                const eventWithRelations = await ctx.db.query.event.findFirst({
                    where: { id: event.id },
                    with: { pools: true, priorityUsers: true },
                });
                if (!eventWithRelations) throw new Error("event vanished");

                const jobsBefore = (await getPaymentTimerJobs(ctx)).length;

                await promoteFromWaitlist(ctx, eventWithRelations);

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: paidUser.id },
                });
                expect(reg?.status).toBe("registered");

                const payments = await ctx.db.query.eventPayment.findMany({
                    where: { eventId: event.id, userId: paidUser.id },
                });
                expect(payments).toHaveLength(1);
                expect(payments[0]?.status).toBe("paid");

                expect(await getPaymentTimerJobs(ctx)).toHaveLength(jobsBefore);
            },
            500_000,
        );

        integrationTest(
            "gives a promoted, unpaid member the 12-hour waiting-list deadline",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 7500,
                    start: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                    end: new Date(Date.now() + 31 * 24 * 60 * 60 * 1000),
                });

                const waiting = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, waiting.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                await ctx.db
                    .update(schema.eventRegistration)
                    .set({ status: "waitlisted", waitlistPosition: 1 })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, event.id),
                            eq(schema.eventRegistration.userId, waiting.id),
                        ),
                    );
                await ctx.db
                    .delete(schema.eventPayment)
                    .where(eq(schema.eventPayment.eventId, event.id));

                const eventWithRelations = await ctx.db.query.event.findFirst({
                    where: { id: event.id },
                    with: { pools: true, priorityUsers: true },
                });
                if (!eventWithRelations) throw new Error("event vanished");

                const before = Date.now();
                await promoteFromWaitlist(ctx, eventWithRelations);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: waiting.id },
                });
                expect(payment?.status).toBe("pending");

                const expected =
                    before + WAITLIST_PROMOTION_GRACE_MINUTES * 60 * 1000;
                const expiresAt = payment?.expiresAt?.getTime() ?? 0;
                expect(expiresAt).toBeGreaterThanOrEqual(expected - 1000);
                expect(expiresAt).toBeLessThanOrEqual(expected + 5000);
            },
            500_000,
        );
    });

    describe("Fristen kappes ved arrangementsstart", () => {
        integrationTest(
            "never lets a payment deadline run past the event start",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const start = new Date(Date.now() + 20 * 60 * 1000);
                const event = await ctx.utils.createTestEvent({
                    capacity: 10,
                    isPaidEvent: true,
                    priceMinor: 5000,
                    start,
                    end: new Date(start.getTime() + 2 * 60 * 60 * 1000),
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });

                expect(payment?.expiresAt?.getTime()).toBe(start.getTime());

                const jobs = await getPaymentTimerJobs(ctx);
                expect(jobs[0]?.delay).toBeLessThanOrEqual(20 * 60 * 1000);
            },
            500_000,
        );

        it("leaves the deadline uncapped once the event has started", () => {
            const now = new Date();
            const started = new Date(now.getTime() - 60 * 60 * 1000);

            const deadline = paymentDeadline(120, started, now);
            expect(deadline.getTime()).toBe(now.getTime() + 120 * 60 * 1000);
        });
    });

    describe("Betaling underveis når fristen går ut", () => {
        integrationTest(
            "extends the deadline once while a Vipps checkout is still open",
            async ({ ctx }) => {
                vi.mocked(vipps.getPaymentDetails).mockResolvedValue({
                    state: "CREATED",
                    aggregate: {
                        authorizedAmount: { currency: "NOK", value: 0 },
                        capturedAmount: { currency: "NOK", value: 0 },
                        refundedAmount: { currency: "NOK", value: 0 },
                        cancelledAmount: { currency: "NOK", value: 0 },
                    },
                } as Awaited<ReturnType<typeof vipps.getPaymentDetails>>);

                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });

                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-live",
                    })
                    .where(eq(schema.eventPayment.id, payment?.id ?? ""));

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: payment?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");

                const extended = await ctx.db.query.eventPayment.findFirst({
                    where: { id: payment?.id ?? "" },
                });
                expect(extended?.status).toBe("pending");
                expect(extended?.deadlineExtendedAt).not.toBeNull();

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: payment?.id ?? "",
                });

                const afterSecond =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: user.id },
                    });
                expect(afterSecond?.status).toBe("cancelled");
            },
            500_000,
        );

        integrationTest(
            "keeps the spot when Vipps says the payment went through",
            async ({ ctx }) => {
                vi.mocked(vipps.getPaymentDetails).mockResolvedValue({
                    state: "AUTHORIZED",
                    aggregate: {
                        authorizedAmount: { currency: "NOK", value: 5000 },
                        capturedAmount: { currency: "NOK", value: 5000 },
                        refundedAmount: { currency: "NOK", value: 0 },
                        cancelledAmount: { currency: "NOK", value: 0 },
                    },
                } as Awaited<ReturnType<typeof vipps.getPaymentDetails>>);

                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-paid-late",
                    })
                    .where(eq(schema.eventPayment.id, payment?.id ?? ""));

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: payment?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");

                const reconciled = await ctx.db.query.eventPayment.findFirst({
                    where: { id: payment?.id ?? "" },
                });
                expect(reconciled?.status).toBe("paid");
                expect(reconciled?.receivedPaymentAt).not.toBeNull();
            },
            500_000,
        );

        integrationTest(
            "extends and flags when Vipps cannot be reached",
            async ({ ctx }) => {
                vi.mocked(vipps.getPaymentDetails).mockRejectedValue(
                    new Error("Vipps er nede"),
                );

                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const payment = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-down",
                    })
                    .where(eq(schema.eventPayment.id, payment?.id ?? ""));

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: payment?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");

                const flagged = await ctx.db.query.eventPayment.findFirst({
                    where: { id: payment?.id ?? "" },
                });
                expect(flagged?.flag).toBe("provider_unreachable");
                expect(flagged?.flaggedAt).not.toBeNull();
                expect(flagged?.deadlineExtendedAt).not.toBeNull();
            },
            500_000,
        );

        integrationTest(
            "still reclaims the spot when the timer's own payment row already failed",
            async ({ ctx }) => {
                vi.mocked(vipps.getPaymentDetails).mockResolvedValue({
                    state: "ABORTED",
                    aggregate: {
                        authorizedAmount: { currency: "NOK", value: 0 },
                        capturedAmount: { currency: "NOK", value: 0 },
                        refundedAmount: { currency: "NOK", value: 0 },
                        cancelledAmount: { currency: "NOK", value: 0 },
                    },
                } as Awaited<ReturnType<typeof vipps.getPaymentDetails>>);

                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const first = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });

                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-aborted",
                        status: "failed",
                        deadlineExtendedAt: new Date(),
                    })
                    .where(eq(schema.eventPayment.id, first?.id ?? ""));

                await ctx.db.insert(schema.eventPayment).values({
                    eventId: event.id,
                    userId: user.id,
                    amountMinor: 5000,
                    currency: "NOK",
                    provider: "vipps",
                    providerPaymentId: "vipps-ref-abandoned",
                    status: "pending",
                });

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: first?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("cancelled");

                const payments = await ctx.db.query.eventPayment.findMany({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(payments.every((p) => p.status === "failed")).toBe(true);
            },
            500_000,
        );

        integrationTest(
            "judges a member on their newest checkout, not the first one",
            async ({ ctx }) => {
                vi.mocked(vipps.getPaymentDetails).mockImplementation(
                    async (reference: string) =>
                        ({
                            state:
                                reference === "vipps-ref-second"
                                    ? "CREATED"
                                    : "ABORTED",
                            aggregate: {
                                authorizedAmount: {
                                    currency: "NOK",
                                    value: 0,
                                },
                                capturedAmount: { currency: "NOK", value: 0 },
                                refundedAmount: { currency: "NOK", value: 0 },
                                cancelledAmount: { currency: "NOK", value: 0 },
                            },
                        }) as Awaited<
                            ReturnType<typeof vipps.getPaymentDetails>
                        >,
                );

                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    isPaidEvent: true,
                    priceMinor: 5000,
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const first = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                await ctx.db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: "vipps-ref-first",
                    })
                    .where(eq(schema.eventPayment.id, first?.id ?? ""));

                await ctx.db.insert(schema.eventPayment).values({
                    eventId: event.id,
                    userId: user.id,
                    amountMinor: 5000,
                    currency: "NOK",
                    provider: "vipps",
                    providerPaymentId: "vipps-ref-second",
                    status: "pending",
                });

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: first?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");
            },
            500_000,
        );
    });

    describe("Timer left behind by a previous sign-up", () => {
        async function seedAbandonedSignup(
            ctx: IntegrationTestContext,
            secondAttempt: { status: "pending" | "paid" },
        ) {
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                capacity: 10,
                isPaidEvent: true,
                priceMinor: 5000,
            });
            const user = await ctx.utils.createTestUser();

            await ctx.utils.createPendingRegistration(event.id, user.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            const abandoned = await ctx.db.query.eventPayment.findFirst({
                where: { eventId: event.id, userId: user.id },
            });

            await ctx.db
                .delete(schema.eventRegistration)
                .where(
                    and(
                        eq(schema.eventRegistration.eventId, event.id),
                        eq(schema.eventRegistration.userId, user.id),
                    ),
                );

            await delay(10);
            await ctx.utils.createPendingRegistration(event.id, user.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            if (secondAttempt.status === "paid") {
                await ctx.db
                    .update(schema.eventPayment)
                    .set({ status: "paid", receivedPaymentAt: new Date() })
                    .where(
                        and(
                            eq(schema.eventPayment.eventId, event.id),
                            eq(schema.eventPayment.userId, user.id),
                            eq(schema.eventPayment.status, "pending"),
                        ),
                    );
            }

            return { event, user, abandonedPaymentId: abandoned?.id ?? "" };
        }

        integrationTest(
            "keeps a spot the member paid for on their second sign-up",
            async ({ ctx }) => {
                const { event, user, abandonedPaymentId } =
                    await seedAbandonedSignup(ctx, { status: "paid" });

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: abandonedPaymentId,
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");
            },
            500_000,
        );

        integrationTest(
            "signing off and on again through the routes keeps the new spot",
            async ({ ctx }) => {
                await ctx.utils.setupGroups();
                await ctx.utils.setupEventCategories();

                const now = Date.now();
                const event = await ctx.utils.createTestEvent({
                    capacity: 10,
                    isPaidEvent: true,
                    priceMinor: 5000,
                    registrationStart: new Date(now - 60 * 60 * 1000),
                    registrationEnd: new Date(now + 48 * 60 * 60 * 1000),
                    start: new Date(now + 72 * 60 * 60 * 1000),
                    end: new Date(now + 76 * 60 * 60 * 1000),
                });

                const user = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
                const client = await ctx.utils.clientForUser(user);

                await client.api.event[":eventId"].registration.$post({
                    param: { eventId: event.id },
                    json: {},
                });
                await resolveRegistrationsForEvent(event.id, ctx);

                const abandoned = await ctx.db.query.eventPayment.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });

                const off = await client.api.event[
                    ":eventId"
                ].registration.$delete({ param: { eventId: event.id } });
                expect(off.status).toBe(200);

                await delay(10);
                await client.api.event[":eventId"].registration.$post({
                    param: { eventId: event.id },
                    json: {},
                });
                await resolveRegistrationsForEvent(event.id, ctx);

                await handlePaymentExpiration(ctx, {
                    eventId: event.id,
                    userId: user.id,
                    paymentId: abandoned?.id ?? "",
                });

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");
            },
            500_000,
        );
    });
});
