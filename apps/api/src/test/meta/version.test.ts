import { delay } from "es-toolkit";
import { describe, expect, vi } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("GET /api/version", () => {
    integrationTest("reports build metadata and uptime", async ({ ctx }) => {
        const client = ctx.utils.client();
        const res = await client.api.version.$get();

        expect(res.status).toBe(200);
        const body = await res.json();

        expect(body.version).toBe("unknown");
        expect(body.commit).toBe("unknown");

        expect(Number.isFinite(body.uptimeSeconds)).toBe(true);
        expect(body.uptimeSeconds).toBeGreaterThanOrEqual(0);
        expect(new Date(body.startedAt).getTime()).toBeLessThanOrEqual(
            Date.now(),
        );
    });

    integrationTest(
        "startedAt is the boot, not the request",
        async ({ ctx }) => {
            const client = ctx.utils.client();
            const first = await (await client.api.version.$get()).json();
            await delay(1100);
            const second = await (await client.api.version.$get()).json();

            expect(second.startedAt).toBe(first.startedAt);
            expect(second.uptimeSeconds).toBeGreaterThan(first.uptimeSeconds);
        },
        500_000,
    );

    integrationTest(
        "reports the release tag the image was built with",
        async () => {
            const before = {
                v: process.env.APP_VERSION,
                s: process.env.GIT_SHA,
            };
            process.env.APP_VERSION = "2026-08-22.release-99";
            process.env.GIT_SHA = "deadbeef";

            try {
                vi.resetModules();
                const { versionRoute } = await import("~/routes/version/list");
                const res = await versionRoute.request("/");
                const body = (await res.json()) as {
                    version: string;
                    commit: string;
                };

                expect(body.version).toBe("2026-08-22.release-99");
                expect(body.commit).toBe("deadbeef");
            } finally {
                process.env.APP_VERSION = before.v;
                process.env.GIT_SHA = before.s;
                vi.resetModules();
            }
        },
    );
});
