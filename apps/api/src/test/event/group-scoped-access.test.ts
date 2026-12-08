import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

const eventBody = (organizerGroupSlug: string) => ({
    title: "Test Event",
    description: "A test event description",
    categorySlug: "bedpres",
    organizerGroupSlug,
    location: "Oslo, Norway",
    imageUrl: null,
    start: "2025-12-01T18:00:00Z",
    end: "2025-12-01T20:00:00Z",
    registrationStart: null,
    registrationEnd: "2025-11-30T23:59:59Z",
    cancellationDeadline: null,
    capacity: 50,
    isRegistrationClosed: false,
    requiresSigningUp: true,
    allowWaitlist: true,
    priorityPools: null,
    onlyAllowPrioritized: false,
    canCauseStrikes: false,
    enforcesPreviousStrikes: false,
    isPaidEvent: false,
    price: null,
    contactPersonUserId: null,
    reactionsAllowed: true,
});

describe("group-scoped event access", () => {
    integrationTest(
        "a group leader with leader permissions can create events for their own group only",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(leader);

            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const group = await ctx.utils.createTestGroup({
                slug: "fadderkom-test",
            });
            await ctx.db
                .update(schema.group)
                .set({ leaderPermissions: ["events:create"] })
                .where(eq(schema.group.slug, group.slug));
            await ctx.db.insert(schema.groupMembership).values({
                userId: leader.id,
                groupSlug: group.slug,
                role: "leader",
            });

            const own = await client.api.event.$post({
                json: eventBody(group.slug),
            });
            expect(own.status).toBe(201);

            const other = await client.api.event.$post({
                json: eventBody("webba"),
            });
            expect(other.status).toBe(403);
        },
        500_000,
    );

    integrationTest(
        "a global events:create still works for any group (non-regression)",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);

            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();
            await ctx.utils.giveUserPermissions(user, ["events:create"]);

            const response = await client.api.event.$post({
                json: eventBody("webba"),
            });

            expect(response.status).toBe(201);
        },
        500_000,
    );

    integrationTest(
        "a leader cannot update another group's event",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(leader);

            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const group = await ctx.utils.createTestGroup({
                slug: "fadderkom-update-test",
            });
            await ctx.db
                .update(schema.group)
                .set({ leaderPermissions: ["events:update"] })
                .where(eq(schema.group.slug, group.slug));
            await ctx.db.insert(schema.groupMembership).values({
                userId: leader.id,
                groupSlug: group.slug,
                role: "leader",
            });

            const foreign = await ctx.utils.createTestEvent({
                organizerGroupSlug: "webba",
            });

            const response = await client.api.event[":id"].$put({
                param: { id: foreign.id },
                json: eventBody("webba"),
            });

            expect(response.status).toBe(403);
        },
        500_000,
    );

    integrationTest(
        "the group's leaderPermissions let its leader create, update and delete its events",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(leader);

            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const group = await ctx.utils.createTestGroup({
                slug: "plask-test",
            });
            await ctx.db
                .update(schema.group)
                .set({
                    leaderPermissions: [
                        "events:create",
                        "events:update",
                        "events:delete",
                        "events:registrations:manage",
                        "events:registrations:checkin",
                        "events:payments:view",
                    ],
                })
                .where(eq(schema.group.slug, group.slug));
            await ctx.db.insert(schema.groupMembership).values({
                userId: leader.id,
                groupSlug: group.slug,
                role: "leader",
            });

            const created = await client.api.event.$post({
                json: eventBody(group.slug),
            });
            expect(created.status).toBe(201);
            const { eventId } = await created.json();

            const updated = await client.api.event[":id"].$put({
                param: { id: eventId },
                json: eventBody(group.slug),
            });
            expect(updated.status).toBe(200);

            const foreign = await ctx.utils.createTestEvent({
                organizerGroupSlug: "webba",
            });
            const foreignUpdate = await client.api.event[":id"].$put({
                param: { id: foreign.id },
                json: eventBody("webba"),
            });
            expect(foreignUpdate.status).toBe(403);

            const deleted = await client.api.event[":eventId"].$delete({
                param: { eventId },
            });
            expect(deleted.status).toBe(200);
        },
        500_000,
    );

    integrationTest(
        "a leader set with payments:view and check-in may strike, but still cannot refund",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(leader);
            const attendee = await ctx.utils.createTestUser();

            await ctx.utils.setupGroups();
            await ctx.utils.setupEventCategories();

            const group = await ctx.utils.createTestGroup({
                slug: "plask-payments-test",
            });
            await ctx.db
                .update(schema.group)
                .set({
                    leaderPermissions: [
                        "events:create",
                        "events:update",
                        "events:delete",
                        "events:registrations:manage",
                        "events:registrations:checkin",
                        "events:payments:view",
                    ],
                })
                .where(eq(schema.group.slug, group.slug));
            await ctx.db.insert(schema.groupMembership).values({
                userId: leader.id,
                groupSlug: group.slug,
                role: "leader",
            });

            const event = await ctx.utils.createTestEvent({
                organizerGroupSlug: group.slug,
                isPaidEvent: true,
            });
            await ctx.db.insert(schema.eventRegistration).values({
                eventId: event.id,
                userId: attendee.id,
                status: "registered",
            });

            const payments = await client.api.event[":eventId"].payments.$get({
                param: { eventId: event.id },
                query: {},
            });
            expect(payments.status).toBe(200);

            const checkin = await client.api.event[":eventId"].registration[
                ":userId"
            ].attendance.$patch({
                param: { eventId: event.id, userId: attendee.id },
                json: { attended: true },
            });
            expect(checkin.status).toBe(200);

            const refund = await client.api.event[":eventId"].payments[
                ":paymentId"
            ].refund.$post({
                param: {
                    eventId: event.id,
                    paymentId: "00000000-0000-4000-8000-000000000000",
                },
            });
            expect(refund.status).toBe(403);

            const strike = await client.api.event.strikes.$post({
                json: {
                    userId: attendee.id,
                    eventId: event.id,
                    count: 1,
                    reason: "Møtte ikke opp",
                },
            });
            expect(strike.status).toBe(201);
        },
        500_000,
    );
});
