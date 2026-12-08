import { isFeideCallback } from "@leonardo/auth/feide";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("Feide callback route", () => {
    integrationTest(
        "matches the route Better Auth actually serves the callback on",
        async ({ ctx }) => {
            const { path } = ctx.auth.api.callbackOAuth;

            expect(isFeideCallback({ path, params: { id: "feide" } })).toBe(
                true,
            );
        },
    );

    integrationTest("ignores other providers and other routes", async () => {
        expect(
            isFeideCallback({
                path: "/callback/:id",
                params: { id: "google" },
            }),
        ).toBe(false);
        expect(
            isFeideCallback({
                path: "/oauth2/callback/:providerId",
                params: { providerId: "feide" },
            }),
        ).toBe(false);
        expect(isFeideCallback({ path: "/callback/:id" })).toBe(false);
    });
});
