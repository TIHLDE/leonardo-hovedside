import { schema } from "@leonardo/db";
import { expect } from "vitest";
import seed from "~/db/seed";
import { integrationTest } from "./config/integration";

integrationTest(
    "Test that dependencies are working",
    async ({ ctx }) => {
        const users = await ctx.db.select().from(schema.user).limit(10);

        expect(Array.isArray(users)).toBe(true);

        await ctx.cache.set("test-key", "test-value");
        const value = await ctx.cache.get("test-key");

        expect(value).toBe("test-value");

        const queue = ctx.queue.getQueue("registration");

        expect(queue).toBeDefined();
        expect(typeof queue.add).toBe("function");
    },
    500_000,
);

integrationTest(
    "Database seeding should run without throwing errors",
    async ({ ctx }) => {
        await seed(ctx);

        expect(true).toBe(true);
    },
    500_000,
);
