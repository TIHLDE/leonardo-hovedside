import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { describe, expect, vi } from "vitest";
import { handlePaymentExpiration } from "~/lib/event/payment";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";

vi.mock("~/lib/vipps", () => ({
    refundPayment: vi.fn().mockResolvedValue(undefined),
    capturePayment: vi.fn().mockResolvedValue(undefined),
    createPayment: vi.fn(),
    getPaymentDetails: vi.fn(),
    setupWebhooks: vi.fn(),
    verifyVippsWebhookRequest: vi.fn(),
}));

describe("registering again after a cancelled registration", () => {
    integrationTest(
        "lets a member whose payment deadline expired register again",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                capacity: 10,
                isPaidEvent: true,
                priceMinor: 51000,
            });

            const user = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(user, [
                "events:registrations:create",
            ]);
            await ctx.utils.acceptEventRules(user.id);
            const client = await ctx.utils.clientForUser(user);

            await ctx.utils.createPendingRegistration(event.id, user.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            const payment = await ctx.db.query.eventPayment.findFirst({
                where: { eventId: event.id, userId: user.id },
            });
            expect(payment).toBeDefined();

            await handlePaymentExpiration(ctx, {
                eventId: event.id,
                userId: user.id,
                paymentId: payment?.id ?? "",
            });

            const cancelled = await ctx.db.query.eventRegistration.findFirst({
                where: { eventId: event.id, userId: user.id },
            });
            expect(cancelled?.status).toBe("cancelled");

            const response = await client.api.event[
                ":eventId"
            ].registration.$post({
                param: { eventId: event.id },
                json: {},
            });

            expect(response.status).toBe(200);

            const rows = await ctx.db.query.eventRegistration.findMany({
                where: { eventId: event.id, userId: user.id },
            });
            expect(rows).toHaveLength(1);
            expect(rows[0]?.status).toBe("pending");
            expect(rows[0]?.waitlistPosition).toBeNull();
            expect(rows[0]?.attendedAt).toBeNull();

            await resolveRegistrationsForEvent(event.id, ctx);
            const revived = await ctx.db.query.eventRegistration.findFirst({
                where: { eventId: event.id, userId: user.id },
            });
            expect(revived?.status).toBe("registered");
        },
        500_000,
    );

    integrationTest(
        "still refuses a member who is holding the spot right now",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({ capacity: 10 });

            const user = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(user, [
                "events:registrations:create",
            ]);
            await ctx.utils.acceptEventRules(user.id);
            const client = await ctx.utils.clientForUser(user);

            await ctx.utils.createPendingRegistration(event.id, user.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            const response = await client.api.event[
                ":eventId"
            ].registration.$post({
                param: { eventId: event.id },
                json: {},
            });

            expect(response.status).toBe(409);
            const json = (await response.json()) as unknown as {
                message: string;
            };
            expect(json.message).toBe(
                "User is already registered for this event",
            );
        },
        500_000,
    );

    integrationTest(
        "does not revive a cancelled spot when the event is full",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({ capacity: 1 });

            const cancelledUser = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(cancelledUser, [
                "events:registrations:create",
            ]);
            await ctx.utils.acceptEventRules(cancelledUser.id);
            const client = await ctx.utils.clientForUser(cancelledUser);

            await ctx.utils.createPendingRegistration(
                event.id,
                cancelledUser.id,
            );
            await resolveRegistrationsForEvent(event.id, ctx);

            await ctx.db
                .update(schema.eventRegistration)
                .set({ status: "cancelled", waitlistPosition: null })
                .where(
                    and(
                        eq(schema.eventRegistration.eventId, event.id),
                        eq(schema.eventRegistration.userId, cancelledUser.id),
                    ),
                );

            const replacement = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, replacement.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            const response = await client.api.event[
                ":eventId"
            ].registration.$post({
                param: { eventId: event.id },
                json: {},
            });
            expect(response.status).toBe(200);

            await resolveRegistrationsForEvent(event.id, ctx);

            const returning = await ctx.db.query.eventRegistration.findFirst({
                where: { eventId: event.id, userId: cancelledUser.id },
            });
            expect(returning?.status).toBe("waitlisted");

            const holder = await ctx.db.query.eventRegistration.findFirst({
                where: { eventId: event.id, userId: replacement.id },
            });
            expect(holder?.status).toBe("registered");
        },
        500_000,
    );
});
