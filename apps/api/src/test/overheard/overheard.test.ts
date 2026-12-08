import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import type { IntegrationTestContext } from "~/test/config/integration";
import { integrationTest } from "~/test/config/integration";

function publicClient(ctx: IntegrationTestContext, ip: string) {
    return ctx.utils.client({ "x-forwarded-for": ip });
}

async function reviewer(ctx: IntegrationTestContext) {
    const user = await ctx.utils.createTestUser();
    await ctx.utils.giveUserPermissions(user, ["overheard:manage"]);
    return ctx.utils.clientForUser(user);
}

describe("Overhørt", () => {
    integrationTest(
        "an anonymous quote waits for review and is not shown",
        async ({ ctx }) => {
            const client = publicClient(ctx, "203.0.113.20");

            const response = await client.api.overheard.$post({
                json: {
                    text: "  Er det lov å lime med varmelim?  ",
                    saidBy: "",
                },
            });
            expect(response.status).toBe(201);

            const stored = await ctx.db.query.overheardQuote.findFirst();
            expect(stored?.status).toBe("pending");
            expect(stored?.text).toBe("Er det lov å lime med varmelim?");
            expect(stored?.saidBy).toBeNull();
            expect(stored?.reviewedById).toBeNull();

            const list = await client.api.overheard.$get({ query: {} });
            expect(list.status).toBe(200);
            expect((await list.json()).items).toEqual([]);
        },
    );

    integrationTest("a quote that is too short is refused", async ({ ctx }) => {
        const response = await publicClient(
            ctx,
            "203.0.113.21",
        ).api.overheard.$post({ json: { text: " a " } });
        expect(response.status).toBe(400);
        expect(await ctx.db.$count(schema.overheardQuote)).toBe(0);
    });

    integrationTest(
        "one client can send five quotes an hour",
        async ({ ctx }) => {
            const client = publicClient(ctx, "203.0.113.22");
            for (let i = 0; i < 5; i++) {
                const ok = await client.api.overheard.$post({
                    json: { text: `Sitat nummer ${i}` },
                });
                expect(ok.status).toBe(201);
            }

            const blocked = await client.api.overheard.$post({
                json: { text: "Ett for mye" },
            });
            expect(blocked.status).toBe(429);

            const other = await publicClient(
                ctx,
                "203.0.113.23",
            ).api.overheard.$post({ json: { text: "Fra en annen maskin" } });
            expect(other.status).toBe(201);
            expect(await ctx.db.$count(schema.overheardQuote)).toBe(6);
        },
    );

    integrationTest(
        "only reviewers see the queue and decide",
        async ({ ctx }) => {
            await publicClient(ctx, "203.0.113.24").api.overheard.$post({
                json: { text: "Hvem har lånt skjærematta mi?" },
            });
            const quote = await ctx.db.query.overheardQuote.findFirst();
            if (!quote) throw new Error("quote missing");

            const member = await ctx.utils.clientForUser(
                await ctx.utils.createTestUser(),
            );
            expect(
                (await member.api.overheard.review.$get({ query: {} })).status,
            ).toBe(403);
            expect(
                (
                    await member.api.overheard[":id"].$patch({
                        param: { id: quote.id },
                        json: { status: "approved" },
                    })
                ).status,
            ).toBe(403);

            const board = await reviewer(ctx);
            const queue = await board.api.overheard.review.$get({ query: {} });
            expect(queue.status).toBe(200);
            const queued = await queue.json();
            expect(queued.items.map((item) => item.id)).toEqual([quote.id]);

            const approved = await board.api.overheard[":id"].$patch({
                param: { id: quote.id },
                json: { status: "approved" },
            });
            expect(approved.status).toBe(200);
            expect((await approved.json()).status).toBe("approved");

            const list = await (
                await publicClient(ctx, "203.0.113.25").api.overheard.$get({
                    query: {},
                })
            ).json();
            expect(list.items).toHaveLength(1);
            expect(list.items[0]).toMatchObject({
                id: quote.id,
                text: "Hvem har lånt skjærematta mi?",
                saidBy: null,
            });

            const emptyQueue = await (
                await board.api.overheard.review.$get({ query: {} })
            ).json();
            expect(emptyQueue.items).toEqual([]);
        },
    );

    integrationTest(
        "rejected quotes stay hidden and can be deleted",
        async ({ ctx }) => {
            const client = publicClient(ctx, "203.0.113.26");
            await client.api.overheard.$post({
                json: { text: "Noe som ikke bør på nett", saidBy: "En person" },
            });
            const quote = await ctx.db.query.overheardQuote.findFirst();
            if (!quote) throw new Error("quote missing");

            const board = await reviewer(ctx);
            const rejected = await board.api.overheard[":id"].$patch({
                param: { id: quote.id },
                json: { status: "rejected" },
            });
            expect(rejected.status).toBe(200);

            const list = await (
                await client.api.overheard.$get({ query: {} })
            ).json();
            expect(list.items).toEqual([]);

            const rejectedQueue = await (
                await board.api.overheard.review.$get({
                    query: { status: "rejected" },
                })
            ).json();
            expect(rejectedQueue.items.map((item) => item.id)).toEqual([
                quote.id,
            ]);

            const deleted = await board.api.overheard[":id"].$delete({
                param: { id: quote.id },
            });
            expect(deleted.status).toBe(200);
            expect(await ctx.db.$count(schema.overheardQuote)).toBe(0);

            const again = await board.api.overheard[":id"].$delete({
                param: { id: quote.id },
            });
            expect(again.status).toBe(404);

            const invalid = await board.api.overheard[":id"].$delete({
                param: { id: "ikke-en-id" },
            });
            expect(invalid.status).toBe(400);
        },
    );

    integrationTest(
        "the newest approval comes first, page by page",
        async ({ ctx }) => {
            const ids: string[] = [];
            for (let i = 0; i < 3; i++) {
                const [row] = await ctx.db
                    .insert(schema.overheardQuote)
                    .values({
                        text: `Sitat ${i}`,
                        status: "approved",
                        reviewedAt: new Date(Date.UTC(2026, 10, 1 + i)),
                    })
                    .returning();
                if (row) ids.push(row.id);
            }

            const client = publicClient(ctx, "203.0.113.27");
            const first = await (
                await client.api.overheard.$get({ query: { pageSize: "2" } })
            ).json();
            expect(first.items.map((item) => item.id)).toEqual([
                ids[2],
                ids[1],
            ]);
            expect(first.nextPage).toBe(1);

            const second = await (
                await client.api.overheard.$get({
                    query: { pageSize: "2", page: "1" },
                })
            ).json();
            expect(second.items.map((item) => item.id)).toEqual([ids[0]]);
            expect(second.nextPage).toBeNull();
        },
    );
});
