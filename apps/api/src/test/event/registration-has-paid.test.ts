import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("event detail registration.hasPaid", () => {
    integrationTest(
        "is false while the payment for a paid event is still pending",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                isPaidEvent: true,
                priceMinor: 10000,
            });
            const user = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, user.id);
            await ctx.db.insert(schema.eventPayment).values({
                eventId: event.id,
                userId: user.id,
                amountMinor: 10000,
                status: "pending",
            });

            const client = await ctx.utils.clientForUser(user);
            const response = await client.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(response.status).toBe(200);
            const body = await response.json();
            if (typeof body === "string") throw new Error(body);
            expect(body.registration?.hasPaid).toBe(false);
        },
        500_000,
    );

    integrationTest(
        "carries the deadline of the unpaid obligation, so the page can ask for payment",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                isPaidEvent: true,
                priceMinor: 10000,
            });
            const user = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, user.id);
            const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
            await ctx.db.insert(schema.eventPayment).values({
                eventId: event.id,
                userId: user.id,
                amountMinor: 10000,
                status: "pending",
                expiresAt,
            });

            const client = await ctx.utils.clientForUser(user);
            const response = await client.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(response.status).toBe(200);
            const body = await response.json();
            if (typeof body === "string") throw new Error(body);
            expect(body.registration?.paymentExpiresAt).toBe(
                expiresAt.toISOString(),
            );
        },
        500_000,
    );

    integrationTest(
        "drops the deadline once the payment is completed",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                isPaidEvent: true,
                priceMinor: 10000,
            });
            const user = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, user.id);
            await ctx.db.insert(schema.eventPayment).values([
                {
                    eventId: event.id,
                    userId: user.id,
                    amountMinor: 10000,
                    status: "pending",
                    expiresAt: new Date(Date.now() + 30 * 60 * 1000),
                },
                {
                    eventId: event.id,
                    userId: user.id,
                    amountMinor: 10000,
                    status: "paid",
                },
            ]);

            const client = await ctx.utils.clientForUser(user);
            const response = await client.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(response.status).toBe(200);
            const body = await response.json();
            if (typeof body === "string") throw new Error(body);
            expect(body.registration?.hasPaid).toBe(true);
            expect(body.registration?.paymentExpiresAt).toBeNull();
        },
        500_000,
    );

    integrationTest(
        "is true once the payment is completed",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                isPaidEvent: true,
                priceMinor: 10000,
            });
            const user = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, user.id);
            await ctx.db.insert(schema.eventPayment).values({
                eventId: event.id,
                userId: user.id,
                amountMinor: 10000,
                status: "paid",
            });

            const client = await ctx.utils.clientForUser(user);
            const response = await client.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(response.status).toBe(200);
            const body = await response.json();
            if (typeof body === "string") throw new Error(body);
            expect(body.registration?.hasPaid).toBe(true);
        },
        500_000,
    );

    integrationTest(
        "is false on a free event, where no payment exists",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({});
            const user = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, user.id);

            const client = await ctx.utils.clientForUser(user);
            const response = await client.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(response.status).toBe(200);
            const body = await response.json();
            if (typeof body === "string") throw new Error(body);
            expect(body.registration?.hasPaid).toBe(false);

            const payments = await ctx.db.query.eventPayment.findMany({
                where: { eventId: event.id, userId: user.id },
            });
            expect(payments).toHaveLength(0);
        },
        500_000,
    );
});
