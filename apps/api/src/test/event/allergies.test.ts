import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import seedAllergies from "~/db/seed/user";
import { integrationTest } from "~/test/config/integration";

async function createEvent(ctx: any, slug: string) {
    await ctx.utils.setupGroups();
    await ctx.utils.setupEventCategories();
    await seedAllergies(ctx);

    return await ctx.utils.createTestEvent({
        title: "Immeball",
        slug,
        organizerGroupSlug: "index",
        capacity: 50,
    });
}

async function joinWithAllergies(
    ctx: any,
    eventId: string,
    userId: string,
    options: {
        slugs?: string[];
        custom?: string[];
        confirmed?: boolean;
    },
) {
    await ctx.db.insert(schema.eventRegistration).values({
        eventId,
        userId,
        status: "registered",
    });

    await ctx.db.insert(schema.userSettings).values({
        userId,
        gender: "other",
        acceptsEventRules: true,
        receiveMailCommunication: true,
        customAllergies: options.custom ?? [],
        allergiesConfirmedAt: options.confirmed ? new Date() : null,
    });

    for (const slug of options.slugs ?? []) {
        await ctx.db.insert(schema.userAllergy).values({
            userId,
            allergySlug: slug,
        });
    }
}

describe("event allergies", () => {
    integrationTest(
        "counts answered, unanswered and allergic participants separately",
        async ({ ctx }) => {
            const event = await createEvent(ctx, "immeball-tellinger");

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["events:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const allergic = await ctx.utils.createTestUser();
            const alsoAllergic = await ctx.utils.createTestUser();
            const none = await ctx.utils.createTestUser();
            const silent = await ctx.utils.createTestUser();

            await joinWithAllergies(ctx, event.id, allergic.id, {
                slugs: ["gluten"],
                custom: ["Bringebær"],
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, alsoAllergic.id, {
                slugs: ["gluten", "nuts"],
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, none.id, {
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, silent.id, {});

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            expect(response.status).toBe(200);
            const body = await response.json();

            expect(body.totalParticipants).toBe(4);
            expect(body.withAllergies).toBe(2);
            expect(body.confirmedNone).toBe(1);
            expect(body.notAnswered).toBe(1);
            expect(
                body.withAllergies + body.confirmedNone + body.notAnswered,
            ).toBe(body.totalParticipants);

            expect(body.summary[0]).toEqual({
                label: "Glutenholdig korn",
                count: 2,
                custom: false,
            });
            expect(body.summary).toContainEqual({
                label: "Bringebær",
                count: 1,
                custom: true,
            });

            expect(body.participants.length).toBe(2);
        },
        500_000,
    );

    integrationTest(
        "counts the same free text once regardless of casing",
        async ({ ctx }) => {
            const event = await createEvent(ctx, "immeball-fritekst");

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["events:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const first = await ctx.utils.createTestUser();
            const second = await ctx.utils.createTestUser();

            await joinWithAllergies(ctx, event.id, first.id, {
                custom: ["Nøtter"],
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, second.id, {
                custom: ["nøtter"],
                confirmed: true,
            });

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            const body = await response.json();
            expect(body.summary).toEqual([
                { label: "Nøtter", count: 2, custom: true },
            ]);
        },
        500_000,
    );

    integrationTest(
        "merges catalogue rows that share a label",
        async ({ ctx }) => {
            await ctx.db.insert(schema.allergy).values([
                { slug: "peanotter", label: "Peanøtter" },
                { slug: "peanøtter", label: "Peanøtter" },
            ]);

            const event = await createEvent(ctx, "immeball-duplikater");

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["events:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const first = await ctx.utils.createTestUser();
            const second = await ctx.utils.createTestUser();

            await joinWithAllergies(ctx, event.id, first.id, {
                slugs: ["peanotter", "peanøtter"],
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, second.id, {
                slugs: ["peanotter"],
                confirmed: true,
            });

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            const body = await response.json();
            expect(body.summary).toEqual([
                { label: "Peanøtter", count: 2, custom: false },
            ]);
            const listed = body.participants.find((p) => p.userId === first.id);
            expect(listed?.allergies.length).toBe(1);
        },
        500_000,
    );

    integrationTest(
        "counts a catalogue pick and the same word typed by hand as one",
        async ({ ctx }) => {
            const event = await createEvent(ctx, "immeball-blandet");

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["events:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const picked = await ctx.utils.createTestUser();
            const typed = await ctx.utils.createTestUser();

            await joinWithAllergies(ctx, event.id, picked.id, {
                slugs: ["nuts"],
                confirmed: true,
            });
            await joinWithAllergies(ctx, event.id, typed.id, {
                custom: ["nøtter"],
                confirmed: true,
            });

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            const body = await response.json();
            expect(body.summary).toEqual([
                { label: "Nøtter", count: 2, custom: false },
            ]);
        },
        500_000,
    );

    integrationTest(
        "leaves out the waitlist and everyone who cancelled",
        async ({ ctx }) => {
            const event = await createEvent(ctx, "immeball-venteliste");

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["events:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const attending = await ctx.utils.createTestUser();
            const waiting = await ctx.utils.createTestUser();

            await joinWithAllergies(ctx, event.id, attending.id, {
                custom: ["Gluten"],
                confirmed: true,
            });

            await ctx.db.insert(schema.eventRegistration).values({
                eventId: event.id,
                userId: waiting.id,
                status: "waitlisted",
            });
            await ctx.db.insert(schema.userSettings).values({
                userId: waiting.id,
                gender: "other",
                acceptsEventRules: true,
                receiveMailCommunication: true,
                customAllergies: ["Skalldyr"],
                allergiesConfirmedAt: new Date(),
            });

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            const body = await response.json();
            expect(body.totalParticipants).toBe(1);
            expect(body.summary).toEqual([
                { label: "Gluten", count: 1, custom: true },
            ]);
        },
        500_000,
    );

    integrationTest(
        "a plain member cannot read participant allergies",
        async ({ ctx }) => {
            const event = await createEvent(ctx, "immeball-tilgang");

            const member = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(member);

            const response = await client.api.event[":eventId"].allergies.$get({
                param: { eventId: event.id },
            });

            expect(response.status).toBe(403);
        },
        500_000,
    );
});
