import { delay } from "es-toolkit";
import {
    EMAIL_QUEUE_NAME,
    PUSH_QUEUE_NAME,
} from "@leonardo/core/services/queue";
import { describe, expect, vi } from "vitest";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";
import type { IntegrationTestContext } from "~/test/config/integration";

vi.mock("~/lib/vipps", () => ({
    refundPayment: vi.fn(),
    capturePayment: vi.fn(),
    cancelPayment: vi.fn(),
    createPayment: vi.fn(),
    getPaymentDetails: vi.fn(),
    setupWebhooks: vi.fn(),
    verifyVippsWebhookRequest: vi.fn(),
}));

async function queuedJobs(ctx: IntegrationTestContext, name: "email" | "push") {
    const queue = ctx.queue.getQueue(
        name === "email" ? EMAIL_QUEUE_NAME : PUSH_QUEUE_NAME,
    );
    return await queue.getJobs();
}

describe("Notifications from a resolved batch", () => {
    integrationTest(
        "everyone gets their row, their email and their push",
        async ({ ctx }) => {
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                title: "Immatrikuleringsball",
                capacity: 2,
            });

            const members = [];
            for (let i = 0; i < 3; i++) {
                const user = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(event.id, user.id);
                members.push(user);
                await delay(5);
            }

            await resolveRegistrationsForEvent(event.id, ctx);

            const registrations = await ctx.db.query.eventRegistration.findMany(
                {
                    where: { eventId: event.id },
                },
            );
            expect(
                registrations.filter((r) => r.status === "registered"),
            ).toHaveLength(2);
            expect(
                registrations.filter((r) => r.status === "waitlisted"),
            ).toHaveLength(1);

            const rows = await ctx.db.query.notification.findMany({});
            expect(rows).toHaveLength(3);

            const titles = rows.map((row) => row.title).sort();
            expect(
                titles.filter((t) => t.startsWith("Du er påmeldt")),
            ).toHaveLength(2);
            expect(
                titles.filter((t) => t.startsWith("Du er på venteliste")),
            ).toHaveLength(1);

            expect(new Set(rows.map((row) => row.userId)).size).toBe(3);

            const emails = await queuedJobs(ctx, "email");
            expect(emails).toHaveLength(3);

            const pushes = (await queuedJobs(ctx, "push")) as Array<{
                data: { userId: string; notificationId: string | null };
            }>;
            expect(pushes).toHaveLength(3);

            const rowIds = new Set(rows.map((row) => row.id));
            for (const push of pushes) {
                expect(push.data.notificationId).not.toBeNull();
                expect(rowIds.has(push.data.notificationId as string)).toBe(
                    true,
                );
                const row = rows.find((r) => r.id === push.data.notificationId);
                expect(row?.userId).toBe(push.data.userId);
            }
        },
        500_000,
    );
});
