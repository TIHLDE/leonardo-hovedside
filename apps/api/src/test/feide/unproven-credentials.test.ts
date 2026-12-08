import {
    passwordSetupRedirect,
    revokeUnprovenCredentials,
} from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { integrationTest } from "~/test/config/integration";

const FRONTEND = "https://industrielldesign.no";

const credentialsOf = (
    db: Parameters<typeof revokeUnprovenCredentials>[0],
    userId: string,
) =>
    db
        .select({ id: schema.account.id })
        .from(schema.account)
        .where(
            and(
                eq(schema.account.userId, userId),
                eq(schema.account.providerId, "credential"),
            ),
        );

describe("revokeUnprovenCredentials", () => {
    integrationTest(
        "deletes the password and every session of an unverified account",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser("planted@stud.ntnu.no");
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: false })
                .where(eq(schema.user.id, user.id));

            await ctx.db.insert(schema.session).values({
                id: crypto.randomUUID(),
                userId: user.id,
                token: crypto.randomUUID(),
                expiresAt: new Date(Date.now() + 60_000),
                createdAt: new Date(),
                updatedAt: new Date(),
            });

            const revoked = await revokeUnprovenCredentials(ctx.db, user.id);

            expect(revoked).toBe(true);
            expect(await credentialsOf(ctx.db, user.id)).toHaveLength(0);

            const sessions = await ctx.db
                .select({ id: schema.session.id })
                .from(schema.session)
                .where(eq(schema.session.userId, user.id));
            expect(sessions).toHaveLength(0);
        },
    );

    integrationTest(
        "leaves a verified account's password alone",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser("proven@stud.ntnu.no");
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.id, user.id));

            const revoked = await revokeUnprovenCredentials(ctx.db, user.id);

            expect(revoked).toBe(false);
            expect(await credentialsOf(ctx.db, user.id)).toHaveLength(1);
        },
    );

    integrationTest(
        "reports nothing revoked when there was no password to take",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser(
                "feide-only@stud.ntnu.no",
            );
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: false })
                .where(eq(schema.user.id, user.id));
            await ctx.db
                .delete(schema.account)
                .where(eq(schema.account.userId, user.id));

            const revoked = await revokeUnprovenCredentials(ctx.db, user.id);

            expect(revoked).toBe(false);
        },
    );

    integrationTest(
        "does nothing for a user that no longer exists",
        async ({ ctx }) => {
            const revoked = await revokeUnprovenCredentials(
                ctx.db,
                "no-such-user",
            );

            expect(revoked).toBe(false);
        },
    );
});

describe("passwordSetupRedirect", () => {
    it("carries the original destination along", () => {
        expect(
            passwordSetupRedirect(
                "https://industrielldesign.no/arrangementer",
                FRONTEND,
            ),
        ).toBe(
            "https://industrielldesign.no/velg-passord?redirectTo=%2Farrangementer&passwordRevoked=1",
        );
    });

    it("keeps the query string of where they were headed", () => {
        expect(
            passwordSetupRedirect(
                "https://industrielldesign.no/arrangementer?side=2",
                FRONTEND,
            ),
        ).toBe(
            "https://industrielldesign.no/velg-passord?redirectTo=%2Farrangementer%3Fside%3D2&passwordRevoked=1",
        );
    });

    it("refuses to carry a destination on another origin", () => {
        expect(
            passwordSetupRedirect("https://example.com/whatever", FRONTEND),
        ).toBe(
            "https://industrielldesign.no/velg-passord?redirectTo=%2F&passwordRevoked=1",
        );
    });

    it("leaves the redirect alone when it already points at the setup page", () => {
        expect(
            passwordSetupRedirect(
                "https://industrielldesign.no/velg-passord?redirectTo=%2F&passwordRevoked=1",
                FRONTEND,
            ),
        ).toBeNull();
    });

    it("gives up on a location it cannot parse", () => {
        expect(passwordSetupRedirect("not-a-url", FRONTEND)).toBeNull();
    });
});
