import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { userFromToken } from "~/lib/auth";
import {
    type IntegrationTestContext,
    integrationTest,
} from "~/test/config/integration";

async function createPendingUser(ctx: IntegrationTestContext) {
    const user = await ctx.utils.createTestUser();
    await ctx.db
        .update(schema.user)
        .set({ approvalStatus: "pending" })
        .where(eq(schema.user.id, user.id));
    return user;
}

async function signInCookie(
    ctx: IntegrationTestContext,
    user: { email: string; password: string },
) {
    const response = await ctx.auth.api.signInEmail({
        body: { email: user.email, password: user.password },
        returnHeaders: true,
    });
    const cookie = response.headers.getSetCookie()[0]?.split(";")[0];
    if (!cookie) throw new Error("Invalid cookies returned by auth call");
    return cookie;
}

function pngUpload() {
    const formData = new FormData();
    formData.append(
        "file",
        new Blob([Buffer.from("test content")], { type: "image/png" }),
        "test.png",
    );
    return formData;
}

describe("pending accounts outside requireAuth", () => {
    integrationTest(
        "a pending account cannot upload through requireAuthOrApiKey",
        async ({ ctx }) => {
            const pending = await createPendingUser(ctx);
            const cookie = await signInCookie(ctx, pending);

            const response = await ctx.app.request("/api/assets", {
                method: "POST",
                headers: { Cookie: cookie },
                body: pngUpload(),
            });

            expect(response.status).toBe(403);
        },
        300_000,
    );

    integrationTest(
        "an approved account can still upload with a cookie session",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            const cookie = await signInCookie(ctx, member);

            const response = await ctx.app.request("/api/assets", {
                method: "POST",
                headers: { Cookie: cookie },
                body: pngUpload(),
            });

            expect(response.status).not.toBe(403);
            expect(response.status).not.toBe(401);
        },
        300_000,
    );

    integrationTest(
        "a token without a session carries the stored approval status",
        async ({ ctx }) => {
            const pending = await createPendingUser(ctx);
            const member = await ctx.utils.createTestUser();

            const pendingUser = await userFromToken(ctx, pending.id, {});
            const memberUser = await userFromToken(ctx, member.id, {});
            const machine = await userFromToken(ctx, "no-such-user", {});

            expect(pendingUser.approvalStatus).toBe("pending");
            expect(memberUser.approvalStatus).not.toBe("pending");
            expect(machine.approvalStatus).toBeNull();
        },
        300_000,
    );

    integrationTest(
        "a token for a banned account is refused",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ banned: true })
                .where(eq(schema.user.id, member.id));

            await expect(userFromToken(ctx, member.id, {})).rejects.toThrow();
        },
        300_000,
    );
});
