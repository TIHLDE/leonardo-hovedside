import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("security headers", () => {
    integrationTest(
        "API responses forbid sniffing and framing",
        async ({ ctx }) => {
            const response = await ctx.app.request("/api");
            expect(response.headers.get("x-content-type-options")).toBe(
                "nosniff",
            );
            expect(response.headers.get("x-frame-options")).toBe("DENY");
            expect(response.headers.get("strict-transport-security")).toContain(
                "max-age=",
            );
        },
    );
});
