import { env } from "@leonardo/core/env";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect, vi } from "vitest";
import { integrationTest } from "~/test/config/integration";
import type { IntegrationTestContext } from "~/test/config/integration";

describe("password recovery without a chosen password", () => {
    integrationTest(
        "a member with no credential account still gets a reset mail",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();

            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.id, user.id));
            await ctx.db
                .delete(schema.account)
                .where(eq(schema.account.userId, user.id));

            const sendReset = vi.spyOn(ctx.email, "sendPasswordResetMail");

            const response = await requestReset(ctx, user.email);
            expect(response.status).toBe(200);

            expect(sendReset).toHaveBeenCalledWith(
                expect.objectContaining({ to: user.email }),
            );
        },
    );

    integrationTest(
        "completing the reset gives a password-less member a working login",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.id, user.id));
            await ctx.db
                .delete(schema.account)
                .where(eq(schema.account.userId, user.id));

            const sendReset = vi.spyOn(ctx.email, "sendPasswordResetMail");
            await requestReset(ctx, user.email);

            const mailedUrl = sendReset.mock.calls[0]?.[0].url;
            expect(mailedUrl).toBeTruthy();
            const token = tokenFromResetUrl(mailedUrl ?? "");
            expect(token).toBeTruthy();

            const newPassword = "et-nytt-passord-123";
            const reset = await ctx.app.request(
                `${env.ROOT_URL}/api/auth/reset-password`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ token, newPassword }),
                },
            );
            expect(reset.status).toBe(200);

            const signIn = await ctx.auth.api.signInEmail({
                body: { email: user.email, password: newPassword },
                asResponse: true,
            });
            expect(signIn.status).toBe(200);
        },
    );

    integrationTest(
        "a member who already has a password also gets one",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.id, user.id));

            const sendReset = vi.spyOn(ctx.email, "sendPasswordResetMail");

            await requestReset(ctx, user.email);

            expect(sendReset).toHaveBeenCalledWith(
                expect.objectContaining({ to: user.email }),
            );
        },
    );
});

function requestReset(ctx: IntegrationTestContext, email: string) {
    return ctx.app.request(`${env.ROOT_URL}/api/auth/request-password-reset`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, redirectTo: "/reset-password" }),
    });
}

function tokenFromResetUrl(url: string): string | null {
    return (
        new URL(url).pathname.match(/\/reset-password\/([^/]+)$/)?.[1] ?? null
    );
}
