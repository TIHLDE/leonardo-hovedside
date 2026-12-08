import { describe, expect, vi } from "vitest";
import type { IntegrationTestContext } from "~/test/config/integration";
import { integrationTest } from "~/test/config/integration";

function publicClient(ctx: IntegrationTestContext, ip: string) {
    return ctx.utils.client({ "x-forwarded-for": ip });
}

const MESSAGE = "Det ble sagt noe stygt til en førsteklassing på festen.";

describe("Si fra", () => {
    integrationTest(
        "an anonymous report is e-mailed without a reply address",
        async ({ ctx }) => {
            const send = vi.spyOn(ctx.email, "sendEmailTemplate");

            const response = await publicClient(
                ctx,
                "203.0.113.40",
            ).api.whistleblowing.$post({
                json: { message: `  ${MESSAGE}  `, contact: "" },
            });
            expect(response.status).toBe(201);

            const call = send.mock.calls.find(
                ([, template]) => template === "CustomEmail",
            );
            expect(call?.[0]).toMatchObject({
                to: "varsling@industrielldesign.no",
                replyTo: undefined,
            });
            expect(JSON.stringify(call?.[2])).toContain(MESSAGE);
            expect(JSON.stringify(call?.[2])).toContain("anonym");
        },
    );

    integrationTest(
        "an e-mail contact becomes the reply address",
        async ({ ctx }) => {
            const send = vi.spyOn(ctx.email, "sendEmailTemplate");

            await publicClient(ctx, "203.0.113.41").api.whistleblowing.$post({
                json: { message: MESSAGE, contact: "svar@example.com" },
            });
            await publicClient(ctx, "203.0.113.41").api.whistleblowing.$post({
                json: { message: MESSAGE, contact: "ring 900 00 000" },
            });

            const calls = send.mock.calls.filter(
                ([, template]) => template === "CustomEmail",
            );
            expect(calls[0]?.[0].replyTo).toBe("svar@example.com");
            expect(calls[1]?.[0].replyTo).toBeUndefined();
            expect(JSON.stringify(calls[1]?.[2])).toContain("ring 900 00 000");
        },
    );

    integrationTest("a too short report is refused", async ({ ctx }) => {
        const response = await publicClient(
            ctx,
            "203.0.113.42",
        ).api.whistleblowing.$post({ json: { message: " hei " } });
        expect(response.status).toBe(400);
    });

    integrationTest("one client can send five an hour", async ({ ctx }) => {
        const client = publicClient(ctx, "203.0.113.43");
        for (let i = 0; i < 5; i++) {
            const ok = await client.api.whistleblowing.$post({
                json: { message: `${MESSAGE} ${i}` },
            });
            expect(ok.status).toBe(201);
        }
        const blocked = await client.api.whistleblowing.$post({
            json: { message: MESSAGE },
        });
        expect(blocked.status).toBe(429);
    });

    integrationTest(
        "a forged first X-Forwarded-For entry does not reset the limit",
        async ({ ctx }) => {
            for (let i = 0; i < 5; i++) {
                const ok = await publicClient(
                    ctx,
                    `198.51.100.${i}, 203.0.113.45`,
                ).api.whistleblowing.$post({
                    json: { message: `${MESSAGE} ${i}` },
                });
                expect(ok.status).toBe(201);
            }
            const blocked = await publicClient(
                ctx,
                "198.51.100.99, 203.0.113.45",
            ).api.whistleblowing.$post({ json: { message: MESSAGE } });
            expect(blocked.status).toBe(429);
        },
    );

    integrationTest(
        "a failed e-mail tells the sender to mail directly",
        async ({ ctx }) => {
            vi.spyOn(ctx.email, "sendEmailTemplate").mockRejectedValueOnce(
                new Error("smtp nede"),
            );

            const response = await publicClient(
                ctx,
                "203.0.113.44",
            ).api.whistleblowing.$post({ json: { message: MESSAGE } });
            expect(response.status).toBe(503);
            expect(JSON.stringify(await response.json())).toContain(
                "varsling@industrielldesign.no",
            );
        },
    );
});
