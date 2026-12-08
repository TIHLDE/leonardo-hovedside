import type { Permission } from "@leonardo/auth/rbac";
import {
    applyFeideStudyPrograms,
    currentAcademicYear,
} from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import {
    type IntegrationTestContext,
    integrationTest,
} from "~/test/config/integration";

describe("POST /api/user/register", () => {
    async function apiKeyWith(
        ctx: IntegrationTestContext,
        permissions: Permission[],
    ): Promise<string> {
        const owner = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(owner, [
            "api-keys:create",
            ...permissions,
        ]);
        const client = await ctx.utils.clientForUser(owner);

        const res = await client.api["api-keys"].$post({
            json: {
                name: `test-${permissions.join("-")}`,
                description: "user-register test key",
                permissions,
            },
        });
        expect(res.status).toBe(201);
        return ((await res.json()) as { key: string }).key;
    }

    async function cohortGroupsOf(
        ctx: IntegrationTestContext,
        userId: string,
    ): Promise<string[]> {
        const rows = await ctx.db
            .select({ slug: schema.groupMembership.groupSlug })
            .from(schema.groupMembership)
            .where(eq(schema.groupMembership.userId, userId));

        return rows
            .map((r) => r.slug)
            .filter((slug) => /^\d{4}$/.test(slug))
            .sort();
    }

    const body = {
        name: "Ola Nordmann",
        email: "olanor@stud.ntnu.no",
        password: "hemmeligpassord",
        studyProgramSlug: "dataingenir",
    };

    integrationTest(
        "creates the member, derives the username and enrols them",
        async ({ ctx }) => {
            await ctx.utils.createTestGroup({
                slug: "dataingenir",
                name: "Dataingeniør",
                type: "STUDY",
            });
            const key = await apiKeyWith(ctx, ["users:create"]);

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(body),
            });

            expect(res.status).toBe(201);
            const created = (await res.json()) as {
                id: string;
                username: string;
                emailVerificationRequired: boolean;
            };
            expect(created.username).toBe("olanor");
            expect(created.emailVerificationRequired).toBe(true);

            const [row] = await ctx.db
                .select()
                .from(schema.user)
                .where(eq(schema.user.id, created.id));
            expect(row?.email).toBe("olanor@stud.ntnu.no");

            const memberships = await ctx.db
                .select()
                .from(schema.groupMembership)
                .where(eq(schema.groupMembership.userId, created.id));
            expect(memberships.map((m) => m.groupSlug)).toContain(
                "dataingenir",
            );
        },
    );

    async function existingFeideAccount(
        ctx: IntegrationTestContext,
        username: string,
    ): Promise<void> {
        const user = await ctx.utils.createTestUser(
            `${username}@privat.example.com`,
        );
        await ctx.db
            .update(schema.user)
            .set({ username })
            .where(eq(schema.user.id, user.id));
    }

    integrationTest(
        "answers 409 when the NTNU username is taken by another address",
        async ({ ctx }) => {
            await ctx.utils.createTestGroup({
                slug: "dataingenir",
                name: "Dataingeniør",
                type: "STUDY",
            });
            await existingFeideAccount(ctx, "olanor");
            const key = await apiKeyWith(ctx, ["users:create"]);

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(body),
            });

            expect(res.status).toBe(409);
            const { message } = (await res.json()) as { message: string };
            expect(message).toContain("olanor");

            const rows = await ctx.db
                .select()
                .from(schema.user)
                .where(eq(schema.user.email, "olanor@stud.ntnu.no"));
            expect(rows).toHaveLength(0);
        },
    );

    integrationTest(
        "the sign-up hook itself rejects a taken username",
        async ({ ctx }) => {
            await existingFeideAccount(ctx, "olanor");

            const res = await ctx.app.request("/api/auth/sign-up/email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: body.name,
                    email: body.email,
                    password: body.password,
                }),
            });

            expect(res.status).toBe(409);
        },
    );

    integrationTest(
        "refuses a non-NTNU address when no username is given",
        async ({ ctx }) => {
            const key = await apiKeyWith(ctx, ["users:create"]);

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify({ ...body, email: "ola@gmail.com" }),
            });

            expect(res.status).toBe(400);
        },
    );

    integrationTest(
        "accepts a private address when the caller names the username",
        async ({ ctx }) => {
            await ctx.utils.createTestGroup({
                slug: "dataingenir",
                name: "Dataingeniør",
                type: "STUDY",
            });
            const key = await apiKeyWith(ctx, ["users:create"]);

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify({
                    ...body,
                    email: "ola@gmail.com",
                    username: "olanor",
                }),
            });

            expect(res.status).toBe(201);
            expect((await res.json()) as { username: string }).toMatchObject({
                username: "olanor",
            });

            const [created] = await ctx.db
                .select({
                    username: schema.user.username,
                    email: schema.user.email,
                })
                .from(schema.user)
                .where(eq(schema.user.username, "olanor"));
            expect(created).toMatchObject({
                username: "olanor",
                email: "ola@gmail.com",
            });
        },
    );

    integrationTest(
        "refuses a named username that is already taken",
        async ({ ctx }) => {
            await ctx.utils.createTestGroup({
                slug: "dataingenir",
                name: "Dataingeniør",
                type: "STUDY",
            });
            const key = await apiKeyWith(ctx, ["users:create"]);
            const taken = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ username: "olanor" })
                .where(eq(schema.user.id, taken.id));

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify({
                    ...body,
                    email: "ola@gmail.com",
                    username: "olanor",
                }),
            });

            expect(res.status).toBe(409);
        },
    );

    integrationTest(
        "ignores a username sent in the body of the public sign-up",
        async ({ ctx }) => {
            const res = await ctx.app.request("/api/auth/sign-up/email", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: "Angriper",
                    email: "angriper@stud.ntnu.no",
                    password: "hemmeligpassord",
                    username: "offeret",
                }),
            });

            const [stolen] = await ctx.db
                .select({ id: schema.user.id })
                .from(schema.user)
                .where(eq(schema.user.username, "offeret"));
            expect(stolen).toBeUndefined();

            if (res.status < 400) {
                const [derived] = await ctx.db
                    .select({ username: schema.user.username })
                    .from(schema.user)
                    .where(eq(schema.user.email, "angriper@stud.ntnu.no"));
                expect(derived?.username).toBe("angriper");
            }
        },
    );

    integrationTest(
        "records the guessed cohort as `derived`, so Feide can correct it",
        async ({ ctx }) => {
            await ctx.utils.createTestGroup({
                slug: "dataingenir",
                name: "Dataingeniør",
                type: "STUDY",
            });
            await ctx.db
                .insert(schema.studyProgram)
                .values({
                    slug: "dataingenir",
                    feideCode: "BIDATA",
                    displayName: "Dataingeniør",
                    type: "bachelor",
                })
                .onConflictDoNothing();
            await ctx.db
                .insert(schema.role)
                .values([{ name: "member" }, { name: "alumni" }])
                .onConflictDoNothing();

            const key = await apiKeyWith(ctx, ["users:create"]);
            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(body),
            });
            expect(res.status).toBe(201);
            const { id } = (await res.json()) as { id: string };

            const guessed = currentAcademicYear();
            const [row] = await ctx.db
                .select({
                    startYear: schema.studyProgramMembership.startYear,
                    source: schema.studyProgramMembership.startYearSource,
                })
                .from(schema.studyProgramMembership)
                .where(eq(schema.studyProgramMembership.userId, id));
            expect(row).toEqual({ startYear: guessed, source: "derived" });
            expect(await cohortGroupsOf(ctx, id)).toEqual([String(guessed)]);

            const real = guessed - 1;
            await applyFeideStudyPrograms(
                ctx.db,
                id,
                [{ code: "BIDATA", startYear: real, active: true }],
                [],
                null,
                new Date(),
            );

            expect(await cohortGroupsOf(ctx, id)).toEqual([String(real)]);
        },
    );

    integrationTest(
        "refuses an API key without users:create",
        async ({ ctx }) => {
            const key = await apiKeyWith(ctx, ["users:view"]);

            const res = await ctx.app.request("/api/user/register", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${key}`,
                },
                body: JSON.stringify(body),
            });

            expect(res.status).toBe(403);
        },
    );

    integrationTest(
        "refuses a signed-in member without an API key",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(member);

            const res = await client.api.user.register.$post({
                json: body,
            });

            expect(res.status).toBe(403);
        },
    );
});
