import { PAYMENT_QUEUE_NAME } from "@leonardo/core/services/queue";
import { describe, expect } from "vitest";
import { DEFAULT_PAYMENT_GRACE_MINUTES } from "~/lib/event/payment";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";

const WEBSITE_CREATE_BODY = {
    title: "Betalt arrangement",
    description: "Opprettet slik nettsiden gjør det",
    categorySlug: "bedpres",
    organizerGroupSlug: "webba",
    location: "Trondheim",
    imageUrl: null,
    start: "2026-12-01T18:00:00Z",
    end: "2026-12-01T20:00:00Z",
    registrationStart: null,
    registrationEnd: "2026-11-30T23:59:59Z",
    cancellationDeadline: null,
    capacity: 50,
    isRegistrationClosed: false,
    requiresSigningUp: true,
    allowWaitlist: true,
    priorityPools: null,
    onlyAllowPrioritized: false,
    canCauseStrikes: false,
    enforcesPreviousStrikes: false,
    isPaidEvent: true,
    price: 200,
    contactPersonUserId: null,
    reactionsAllowed: true,
} as const;

describe("betalingsfrist på betalte arrangementer", () => {
    integrationTest(
        "an event created the way the website creates it can enforce a deadline",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(admin);
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();
            await ctx.utils.giveUserPermissions(admin, [
                "events:create",
                "events:update",
            ]);

            const created = await client.api.event.$post({
                json: WEBSITE_CREATE_BODY,
            });
            expect(created.status).toBe(201);
            const { eventId } = await created.json();

            const detail = await client.api.event[":eventId"].$get({
                param: { eventId },
            });
            expect(detail.status).toBe(200);
            const event = await detail.json();
            if (typeof event === "string") throw new Error(event);
            const graceFromApi = event.payInfo?.paymentGracePeriodMinutes;

            expect(graceFromApi).toBe(DEFAULT_PAYMENT_GRACE_MINUTES);

            const member = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(eventId, member.id);
            await resolveRegistrationsForEvent(eventId, ctx);

            const payment = await ctx.db.query.eventPayment.findFirst({
                where: { eventId, userId: member.id },
            });
            expect(payment?.expiresAt).toBeTruthy();

            const jobs = await ctx.queue.getQueue(PAYMENT_QUEUE_NAME).getJobs();
            expect(jobs).toHaveLength(1);
        },
        500_000,
    );

    integrationTest(
        "the payment deadline cannot be set through the API",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(admin);
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();
            await ctx.utils.giveUserPermissions(admin, [
                "events:create",
                "events:update",
            ]);

            const created = await client.api.event.$post({
                json: WEBSITE_CREATE_BODY,
            });
            const { eventId } = await created.json();

            const saved = await client.api.event[":id"].$put({
                param: { id: eventId },
                json: {
                    ...WEBSITE_CREATE_BODY,
                    paymentGracePeriodMinutes: 0,
                } as unknown as typeof WEBSITE_CREATE_BODY,
            });
            expect(saved.status).toBe(200);

            const detail = await client.api.event[":eventId"].$get({
                param: { eventId },
            });
            const event = await detail.json();
            if (typeof event === "string") throw new Error(event);
            expect(event.payInfo?.paymentGracePeriodMinutes).toBe(
                DEFAULT_PAYMENT_GRACE_MINUTES,
            );

            const member = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(eventId, member.id);
            await resolveRegistrationsForEvent(eventId, ctx);

            const payment = await ctx.db.query.eventPayment.findFirst({
                where: { eventId, userId: member.id },
            });
            expect(payment?.expiresAt).toBeTruthy();
        },
        500_000,
    );
});
