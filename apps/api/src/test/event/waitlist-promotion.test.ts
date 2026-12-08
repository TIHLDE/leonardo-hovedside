import { delay } from "es-toolkit";
import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { promoteFromWaitlist } from "~/lib/event/payment";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";
import type { IntegrationTestContext } from "~/test/config/integration";

async function statusFor(
    ctx: IntegrationTestContext,
    eventId: string,
    userId: string,
) {
    const row = await ctx.db.query.eventRegistration.findFirst({
        where: { eventId, userId },
    });
    return { status: row?.status, position: row?.waitlistPosition };
}

describe("waitlist promotion when a spot is freed", () => {
    integrationTest(
        "unregistering hands the spot to the first person on the waitlist",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                slug: `opprykk-${Date.now()}`,
                capacity: 1,
            });

            const holder = await ctx.utils.createTestUser();
            const waiting = await ctx.utils.createTestUser();

            for (const user of [holder, waiting]) {
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
            }

            await ctx.utils.createPendingRegistration(event.id, holder.id);
            await resolveRegistrationsForEvent(event.id, ctx);
            await delay(10);
            await ctx.utils.createPendingRegistration(event.id, waiting.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            expect((await statusFor(ctx, event.id, holder.id)).status).toBe(
                "registered",
            );
            expect((await statusFor(ctx, event.id, waiting.id)).status).toBe(
                "waitlisted",
            );

            const client = await ctx.utils.clientForUser(holder);
            const response = await client.api.event[
                ":eventId"
            ].registration.$delete({
                param: { eventId: event.id },
            });

            expect(response.status).toBe(200);

            const promoted = await statusFor(ctx, event.id, waiting.id);
            expect(promoted.status).toBe("registered");
            expect(promoted.position).toBeNull();
        },
        500_000,
    );

    integrationTest(
        "leaving the waitlist promotes nobody — no spot was freed",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                slug: `ingen-opprykk-${Date.now()}`,
                capacity: 1,
            });

            const holder = await ctx.utils.createTestUser();
            const first = await ctx.utils.createTestUser();
            const second = await ctx.utils.createTestUser();

            for (const user of [holder, first, second]) {
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
            }

            for (const user of [holder, first, second]) {
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);
                await delay(10);
            }

            expect((await statusFor(ctx, event.id, first.id)).status).toBe(
                "waitlisted",
            );

            const client = await ctx.utils.clientForUser(first);
            await client.api.event[":eventId"].registration.$delete({
                param: { eventId: event.id },
            });

            expect((await statusFor(ctx, event.id, holder.id)).status).toBe(
                "registered",
            );
            expect((await statusFor(ctx, event.id, second.id)).status).toBe(
                "waitlisted",
            );
        },
        500_000,
    );

    integrationTest(
        "an event with room to spare promotes nobody it should not",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const event = await ctx.utils.createTestEvent({
                slug: `ledig-${Date.now()}`,
                capacity: 5,
            });

            const leaving = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(leaving, [
                "events:registrations:create",
            ]);
            await ctx.utils.acceptEventRules(leaving.id);

            await ctx.utils.createPendingRegistration(event.id, leaving.id);
            await resolveRegistrationsForEvent(event.id, ctx);

            const client = await ctx.utils.clientForUser(leaving);
            await client.api.event[":eventId"].registration.$delete({
                param: { eventId: event.id },
            });

            const rows = await ctx.db
                .select()
                .from(schema.eventRegistration)
                .where(
                    and(
                        eq(schema.eventRegistration.eventId, event.id),
                        eq(schema.eventRegistration.status, "registered"),
                    ),
                );

            expect(rows).toHaveLength(0);
        },
        500_000,
    );
});

describe("waitlist promotion when the capacity is raised", () => {
    integrationTest(
        "raising the capacity hands the new spots to the waitlist, in order",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const organizer = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(organizer, ["events:update"]);
            const organizerClient = await ctx.utils.clientForUser(organizer);

            const event = await ctx.utils.createTestEvent({
                slug: `utvidet-${Date.now()}`,
                capacity: 1,
            });

            const holder = await ctx.utils.createTestUser();
            const first = await ctx.utils.createTestUser();
            const second = await ctx.utils.createTestUser();
            const third = await ctx.utils.createTestUser();

            for (const user of [holder, first, second, third]) {
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);
                await delay(10);
            }

            expect((await statusFor(ctx, event.id, first.id)).position).toBe(1);
            expect((await statusFor(ctx, event.id, second.id)).position).toBe(
                2,
            );
            expect((await statusFor(ctx, event.id, third.id)).position).toBe(3);

            const response = await organizerClient.api.event[":id"].$put({
                param: { id: event.id },
                json: { capacity: 3 },
            });
            expect(response.status).toBe(200);

            expect((await statusFor(ctx, event.id, holder.id)).status).toBe(
                "registered",
            );
            expect(await statusFor(ctx, event.id, first.id)).toEqual({
                status: "registered",
                position: null,
            });
            expect(await statusFor(ctx, event.id, second.id)).toEqual({
                status: "registered",
                position: null,
            });
            expect(await statusFor(ctx, event.id, third.id)).toEqual({
                status: "waitlisted",
                position: 1,
            });
        },
        500_000,
    );

    integrationTest(
        "lifting the capacity limit entirely empties the waitlist",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const organizer = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(organizer, ["events:update"]);
            const organizerClient = await ctx.utils.clientForUser(organizer);

            const event = await ctx.utils.createTestEvent({
                slug: `uten-tak-${Date.now()}`,
                capacity: 1,
            });

            const users = [];
            for (let i = 0; i < 3; i++) {
                const user = await ctx.utils.createTestUser();
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);
                await delay(10);
                users.push(user);
            }

            const response = await organizerClient.api.event[":id"].$put({
                param: { id: event.id },
                json: { capacity: null },
            });
            expect(response.status).toBe(200);

            for (const user of users) {
                expect(await statusFor(ctx, event.id, user.id)).toEqual({
                    status: "registered",
                    position: null,
                });
            }
        },
        500_000,
    );

    integrationTest(
        "turning sign-up off promotes nobody, however the capacity reads",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const organizer = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(organizer, ["events:update"]);
            const organizerClient = await ctx.utils.clientForUser(organizer);

            const event = await ctx.utils.createTestEvent({
                slug: `uten-pamelding-${Date.now()}`,
                capacity: 1,
            });

            const holder = await ctx.utils.createTestUser();
            const waiting = await ctx.utils.createTestUser();

            for (const user of [holder, waiting]) {
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);
                await delay(10);
            }

            const response = await organizerClient.api.event[":id"].$put({
                param: { id: event.id },
                json: {
                    requiresSigningUp: false,
                    capacity: null,
                    allowWaitlist: false,
                },
            });
            expect(response.status).toBe(200);

            expect(await statusFor(ctx, event.id, waiting.id)).toEqual({
                status: "waitlisted",
                position: 1,
            });
        },
        500_000,
    );

    integrationTest(
        "an update that does not touch the capacity promotes nobody",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const organizer = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(organizer, ["events:update"]);
            const organizerClient = await ctx.utils.clientForUser(organizer);

            const event = await ctx.utils.createTestEvent({
                slug: `urort-${Date.now()}`,
                capacity: 1,
            });

            const holder = await ctx.utils.createTestUser();
            const waiting = await ctx.utils.createTestUser();

            for (const user of [holder, waiting]) {
                await ctx.utils.giveUserPermissions(user, [
                    "events:registrations:create",
                ]);
                await ctx.utils.acceptEventRules(user.id);
                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);
                await delay(10);
            }

            for (const json of [{ title: "Nytt navn" }, { capacity: 1 }]) {
                const response = await organizerClient.api.event[":id"].$put({
                    param: { id: event.id },
                    json,
                });
                expect(response.status).toBe(200);

                expect(await statusFor(ctx, event.id, waiting.id)).toEqual({
                    status: "waitlisted",
                    position: 1,
                });
            }
        },
        500_000,
    );
});

describe("waitlist promotion counts checked-in members", () => {
    async function seedCheckedInWithWaitlist(
        ctx: IntegrationTestContext,
        capacity: number,
    ) {
        await ctx.utils.setupEventCategories();
        const event = await ctx.utils.createTestEvent({ capacity });
        const attended = await ctx.utils.createTestUser();
        const waiting = await ctx.utils.createTestUser();
        await ctx.db.insert(schema.eventRegistration).values([
            { eventId: event.id, userId: attended.id, status: "attended" },
            {
                eventId: event.id,
                userId: waiting.id,
                status: "waitlisted",
                waitlistPosition: 1,
            },
        ]);
        const loaded = await ctx.db.query.event.findFirst({
            where: { id: event.id },
            with: { pools: true, priorityUsers: true },
        });
        if (!loaded) throw new Error("Event not found");
        return { event: loaded, waiting };
    }

    integrationTest(
        "a checked-in member keeps their seat",
        async ({ ctx }) => {
            const { event, waiting } = await seedCheckedInWithWaitlist(ctx, 1);

            expect(await promoteFromWaitlist(ctx, event)).toBe(false);
            expect((await statusFor(ctx, event.id, waiting.id)).status).toBe(
                "waitlisted",
            );
        },
        500_000,
    );

    integrationTest(
        "a seat that really is free still goes to the waitlist",
        async ({ ctx }) => {
            const { event, waiting } = await seedCheckedInWithWaitlist(ctx, 2);

            expect(await promoteFromWaitlist(ctx, event)).toBe(true);
            expect((await statusFor(ctx, event.id, waiting.id)).status).toBe(
                "registered",
            );
        },
        500_000,
    );
});
