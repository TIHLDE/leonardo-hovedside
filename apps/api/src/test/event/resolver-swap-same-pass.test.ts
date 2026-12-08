import { schema } from "@leonardo/db";
import { describe, expect, vi } from "vitest";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";

vi.mock("~/lib/vipps", () => ({
    refundPayment: vi.fn(),
    capturePayment: vi.fn(),
    cancelPayment: vi.fn(),
    createPayment: vi.fn(),
    getPaymentDetails: vi.fn(),
    setupWebhooks: vi.fn(),
    verifyVippsWebhookRequest: vi.fn(),
}));

describe("Swap inside a single resolver pass", () => {
    integrationTest(
        "a member swapped out mid-pass does not get their spot written back",
        async ({ ctx }) => {
            await ctx.utils.setupEventCategories();

            await ctx.db.insert(schema.group).values({
                slug: "prioritert-gjeng",
                name: "Prioritert gjeng",
                type: "SUBGROUP",
                finesInfo: "",
                finesActivated: false,
            });

            const event = await ctx.utils.createTestEvent({
                capacity: 1,
                isPaidEvent: true,
                priceMinor: 51000,
            });

            await ctx.db.insert(schema.eventPriorityPool).values({
                eventId: event.id,
                groupSlug: "prioritert-gjeng",
            });

            const ordinary = await ctx.utils.createTestUser();
            await ctx.utils.createPendingRegistration(event.id, ordinary.id);

            const prioritised = await ctx.utils.createTestUser();
            await ctx.db.insert(schema.groupMembership).values({
                userId: prioritised.id,
                groupSlug: "prioritert-gjeng",
            });
            await ctx.db.insert(schema.eventRegistration).values({
                eventId: event.id,
                userId: prioritised.id,
                status: "pending",
                createdAt: new Date(Date.now() + 1000),
            });

            await resolveRegistrationsForEvent(event.id, ctx);

            const rows = await ctx.db.query.eventRegistration.findMany({
                where: { eventId: event.id },
            });
            const statusOf = (userId: string) =>
                rows.find((r) => r.userId === userId)?.status;

            expect(statusOf(prioritised.id)).toBe("registered");
            expect(statusOf(ordinary.id)).toBe("waitlisted");
            expect(rows.filter((r) => r.status === "registered")).toHaveLength(
                1,
            );

            const payments = await ctx.db.query.eventPayment.findMany({
                where: { eventId: event.id },
            });
            expect(payments).toHaveLength(1);
            expect(payments[0]?.userId).toBe(prioritised.id);
        },
        500_000,
    );
});
