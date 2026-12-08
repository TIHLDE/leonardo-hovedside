import { delay } from "es-toolkit";
import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { resolveRegistrationsForEvent } from "~/lib/event/resolve-registration";
import { integrationTest } from "~/test/config/integration";

describe("Registration Resolver", () => {
    describe("Basic Registration", () => {
        integrationTest(
            "User registers successfully when event has capacity",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({ capacity: 10 });

                const user = await ctx.utils.createTestUser();

                await ctx.utils.createPendingRegistration(event.id, user.id);

                await resolveRegistrationsForEvent(event.id, ctx);

                const registration =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: user.id },
                    });

                expect(registration?.status).toBe("registered");
                expect(registration?.waitlistPosition).toBeNull();
            },
            500_000,
        );

        integrationTest(
            "User lands on waitlist when event is full",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({ capacity: 1 });

                const user1 = await ctx.utils.createTestUser();
                const user2Data = await ctx.auth.api.createUser({
                    body: {
                        email: "user2@test.com",
                        name: "User Two",
                        password: "test123!",
                    },
                });
                const user2 = user2Data.user;

                await ctx.utils.createPendingRegistration(event.id, user1.id);

                await delay(10);

                await ctx.utils.createPendingRegistration(event.id, user2.id);

                await resolveRegistrationsForEvent(event.id, ctx);

                const reg1 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user1.id },
                });
                expect(reg1?.status).toBe("registered");

                const reg2 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user2.id },
                });
                expect(reg2?.status).toBe("waitlisted");
                expect(reg2?.waitlistPosition).toBe(1);
            },
            500_000,
        );

        integrationTest(
            "Unlimited capacity events never waitlist",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent({
                    capacity: null,
                });

                const start = Date.now();
                const users: Array<Promise<void>> = [];

                async function createAndRegisterUser(i: number) {
                    const userData = await ctx.auth.api.createUser({
                        body: {
                            email: `user${i}@test.com`,
                            name: `User ${i}`,
                            password: "test123!",
                        },
                    });
                    await ctx.utils.createPendingRegistration(
                        event.id,
                        userData.user.id,
                    );
                }

                for (let i = 0; i < 10; i++) {
                    users.push(createAndRegisterUser(i));
                }

                await Promise.all(users);

                const end = Date.now();
                console.log(
                    `Created 100 users and registrations in ${end - start}ms`,
                );

                await resolveRegistrationsForEvent(event.id, ctx);

                const registrations =
                    await ctx.db.query.eventRegistration.findMany({
                        where: { eventId: event.id },
                    });

                expect(registrations).toHaveLength(10);
                for (const reg of registrations) {
                    expect(reg.status).toBe("registered");
                    expect(reg.waitlistPosition).toBeNull();
                }
            },
            500_000,
        );
    });

    describe("Priority Pool System", () => {
        integrationTest(
            "Prioritized user gets spot even when event is full (swap)",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();
                await ctx.utils.setupGroups();

                const event = await ctx.utils.createTestEvent({ capacity: 1 });

                await ctx.db.insert(schema.eventPriorityPool).values({
                    eventId: event.id,
                    groupSlug: "webba",
                    classYear: null,
                });

                const nonPrioritizedUser = await ctx.utils.createTestUser();

                const prioritizedUserData = await ctx.auth.api.createUser({
                    body: {
                        email: "prioritized@test.com",
                        name: "Prioritized User",
                        password: "test123!",
                    },
                });
                const prioritizedUser = prioritizedUserData.user;

                await ctx.db.insert(schema.groupMembership).values({
                    userId: prioritizedUser.id,
                    groupSlug: "webba",
                    role: "member",
                });

                await ctx.utils.createPendingRegistration(
                    event.id,
                    nonPrioritizedUser.id,
                );

                await resolveRegistrationsForEvent(event.id, ctx);

                const nonPriorityReg1 =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: {
                            eventId: event.id,
                            userId: nonPrioritizedUser.id,
                        },
                    });
                expect(nonPriorityReg1?.status).toBe("registered");

                await delay(10);

                await ctx.utils.createPendingRegistration(
                    event.id,
                    prioritizedUser.id,
                );

                await resolveRegistrationsForEvent(event.id, ctx);

                const priorityReg =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: {
                            eventId: event.id,
                            userId: prioritizedUser.id,
                        },
                    });
                expect(priorityReg?.status).toBe("registered");

                const nonPriorityReg2 =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: {
                            eventId: event.id,
                            userId: nonPrioritizedUser.id,
                        },
                    });
                expect(nonPriorityReg2?.status).toBe("waitlisted");
            },
            500_000,
        );

        integrationTest(
            "User must satisfy every criterion in a pool to be prioritized",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();
                await ctx.utils.setupGroups();

                const event = await ctx.utils.createTestEvent({ capacity: 1 });

                await ctx.db.insert(schema.eventPriorityPool).values({
                    eventId: event.id,
                    groupSlug: "dataingenir",
                    classYear: 1,
                });

                const partialUser = await ctx.utils.createTestUser();
                await ctx.db.insert(schema.groupMembership).values({
                    userId: partialUser.id,
                    groupSlug: "dataingenir",
                    role: "member",
                });

                const firstUserData = await ctx.auth.api.createUser({
                    body: {
                        email: "first@test.com",
                        name: "First User",
                        password: "test123!",
                    },
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    firstUserData.user.id,
                );

                await resolveRegistrationsForEvent(event.id, ctx);

                await delay(10);

                await ctx.utils.createPendingRegistration(
                    event.id,
                    partialUser.id,
                );

                await resolveRegistrationsForEvent(event.id, ctx);

                const partialReg =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: partialUser.id },
                    });
                expect(partialReg?.status).toBe("waitlisted");
            },
            500_000,
        );
    });

    describe("Strike System", () => {
        integrationTest(
            "User with 1 strike blocked for 3 hours after registration start",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const now = Date.now();
                const event = await ctx.utils.createTestEvent({
                    registrationStart: new Date(now - 2 * 60 * 60 * 1000),
                    enforcesPreviousStrikes: true,
                });

                const user = await ctx.utils.createTestUser();

                await ctx.db.insert(schema.eventStrike).values({
                    eventId: event.id,
                    userId: user.id,
                    count: 1,
                    reason: "Test strike",
                });

                await ctx.utils.createPendingRegistration(event.id, user.id);

                await resolveRegistrationsForEvent(event.id, ctx);

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("cancelled");
            },
            500_000,
        );

        integrationTest(
            "User with 1 strike can register after 3 hours",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const now = Date.now();
                const event = await ctx.utils.createTestEvent({
                    registrationStart: new Date(now - 4 * 60 * 60 * 1000),
                    enforcesPreviousStrikes: true,
                });

                const user = await ctx.utils.createTestUser();

                await ctx.db.insert(schema.eventStrike).values({
                    eventId: event.id,
                    userId: user.id,
                    count: 1,
                    reason: "Test strike",
                });

                await ctx.utils.createPendingRegistration(event.id, user.id);
                await resolveRegistrationsForEvent(event.id, ctx);

                const reg = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user.id },
                });
                expect(reg?.status).toBe("registered");
            },
            500_000,
        );

        integrationTest(
            "User with 3+ strikes cannot be prioritized when enforcesPreviousStrikes=true",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();
                await ctx.utils.setupGroups();

                const now = Date.now();
                const event = await ctx.utils.createTestEvent({
                    capacity: 1,
                    enforcesPreviousStrikes: true,
                    registrationStart: new Date(now - 13 * 60 * 60 * 1000),
                });

                await ctx.db.insert(schema.eventPriorityPool).values({
                    eventId: event.id,
                    groupSlug: "webba",
                    classYear: null,
                });

                const firstUser = await ctx.utils.createTestUser();
                await ctx.utils.createPendingRegistration(
                    event.id,
                    firstUser.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const strikedUserData = await ctx.auth.api.createUser({
                    body: {
                        email: "striked@test.com",
                        name: "Striked User",
                        password: "test123!",
                    },
                });
                await ctx.db.insert(schema.groupMembership).values({
                    userId: strikedUserData.user.id,
                    groupSlug: "webba",
                    role: "member",
                });
                await ctx.db.insert(schema.eventStrike).values({
                    eventId: event.id,
                    userId: strikedUserData.user.id,
                    count: 3,
                    reason: "Too many strikes",
                });

                await ctx.utils.createPendingRegistration(
                    event.id,
                    strikedUserData.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const strikedReg =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: {
                            eventId: event.id,
                            userId: strikedUserData.user.id,
                        },
                    });
                expect(strikedReg?.status).toBe("waitlisted");
            },
            500_000,
        );
    });

    describe("Waitlist Position Calculation", () => {
        integrationTest(
            "Prioritized waitlist users ordered before non-prioritized",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();
                await ctx.utils.setupGroups();

                const event = await ctx.utils.createTestEvent({ capacity: 1 });

                await ctx.db.insert(schema.eventPriorityPool).values({
                    eventId: event.id,
                    groupSlug: "webba",
                    classYear: null,
                });

                const user1Data = await ctx.auth.api.createUser({
                    body: {
                        email: "user1@test.com",
                        name: "User 1",
                        password: "test123!",
                    },
                });
                await ctx.db.insert(schema.groupMembership).values({
                    userId: user1Data.user.id,
                    groupSlug: "webba",
                    role: "member",
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    user1Data.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                await delay(10);

                const user2Data = await ctx.auth.api.createUser({
                    body: {
                        email: "user2@test.com",
                        name: "User 2",
                        password: "test123!",
                    },
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    user2Data.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                await delay(10);

                const user3Data = await ctx.auth.api.createUser({
                    body: {
                        email: "user3@test.com",
                        name: "User 3",
                        password: "test123!",
                    },
                });
                await ctx.db.insert(schema.groupMembership).values({
                    userId: user3Data.user.id,
                    groupSlug: "webba",
                    role: "member",
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    user3Data.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                await delay(10);

                const user4Data = await ctx.auth.api.createUser({
                    body: {
                        email: "user4@test.com",
                        name: "User 4",
                        password: "test123!",
                    },
                });
                await ctx.utils.createPendingRegistration(
                    event.id,
                    user4Data.user.id,
                );
                await resolveRegistrationsForEvent(event.id, ctx);

                const reg2 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user2Data.user.id },
                });
                const reg3 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user3Data.user.id },
                });
                const reg4 = await ctx.db.query.eventRegistration.findFirst({
                    where: { eventId: event.id, userId: user4Data.user.id },
                });

                expect(reg3?.waitlistPosition).toBe(1);
                expect(reg2?.waitlistPosition).toBe(2);
                expect(reg4?.waitlistPosition).toBe(3);
            },
            500_000,
        );
    });

    describe("Edge Cases", () => {
        integrationTest(
            "Handles event with no pending registrations gracefully",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();

                const event = await ctx.utils.createTestEvent();

                await resolveRegistrationsForEvent(event.id, ctx);

                const registrations =
                    await ctx.db.query.eventRegistration.findMany({
                        where: { eventId: event.id },
                    });
                expect(registrations).toHaveLength(0);
            },
            500_000,
        );
    });

    describe("Seats held by checked-in members", () => {
        integrationTest(
            "a checked-in member keeps their seat from a new registration",
            async ({ ctx }) => {
                await ctx.utils.setupEventCategories();
                const event = await ctx.utils.createTestEvent({ capacity: 1 });
                const attended = await ctx.utils.createTestUser();
                const late = await ctx.utils.createTestUser();
                await ctx.db.insert(schema.eventRegistration).values({
                    eventId: event.id,
                    userId: attended.id,
                    status: "attended",
                });
                await ctx.utils.createPendingRegistration(event.id, late.id);

                await resolveRegistrationsForEvent(event.id, ctx);

                const registration =
                    await ctx.db.query.eventRegistration.findFirst({
                        where: { eventId: event.id, userId: late.id },
                    });
                expect(registration?.status).toBe("waitlisted");
            },
            500_000,
        );
    });
});
