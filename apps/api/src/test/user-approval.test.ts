import { createTestingRole, getUserRoles } from "@leonardo/auth/roles";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import {
    type IntegrationTestContext,
    integrationTest,
} from "~/test/config/integration";

describe("self-registration and approval", () => {
    async function signUp(
        ctx: IntegrationTestContext,
        body: {
            name: string;
            email: string;
            password: string;
            username?: string;
        },
    ) {
        return await ctx.app.request("/api/auth/sign-up/email", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
    }

    async function userByEmail(ctx: IntegrationTestContext, email: string) {
        const [row] = await ctx.db
            .select()
            .from(schema.user)
            .where(eq(schema.user.email, email));
        return row;
    }

    integrationTest(
        "signing up with a taken address leaves the existing member alone",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: null })
                .where(eq(schema.user.id, member.id));

            const res = await signUp(ctx, {
                name: "Noen Andre",
                email: member.email,
                password: "hemmeligpassord",
                username: "noenandre",
            });

            expect(res.status).toBeLessThan(500);
            const row = await userByEmail(ctx, member.email);
            expect(row?.approvalStatus).toBeNull();

            const client = await ctx.utils.clientForUser(member);
            expect((await client.api.groups.mine.$get()).status).toBe(200);
        },
        500_000,
    );

    integrationTest(
        "a private address is accepted, and the account waits for approval",
        async ({ ctx }) => {
            const res = await signUp(ctx, {
                name: "Kari Nordmann",
                email: "kari.nordmann@gmail.com",
                password: "hemmeligpassord",
            });

            expect(res.status).toBe(200);

            const row = await userByEmail(ctx, "kari.nordmann@gmail.com");
            expect(row?.username).toBe("kari.nordmann");
            expect(row?.approvalStatus).toBe("pending");
        },
    );

    integrationTest(
        "a username with a hyphen can sign in again",
        async ({ ctx }) => {
            await signUp(ctx, {
                name: "Ola Nordmann",
                email: "ola-nordmann@gmail.com",
                password: "hemmeligpassord",
            });
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.email, "ola-nordmann@gmail.com"));

            const res = await ctx.app.request("/api/auth/sign-in/username", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: "ola-nordmann",
                    password: "hemmeligpassord",
                }),
            });

            expect(res.status).toBe(200);
        },
    );

    integrationTest(
        "a signed-in user cannot change their own username",
        async ({ ctx }) => {
            await signUp(ctx, {
                name: "Per Nordmann",
                email: "per.nordmann@gmail.com",
                password: "hemmeligpassord",
            });
            await ctx.db
                .update(schema.user)
                .set({ emailVerified: true })
                .where(eq(schema.user.email, "per.nordmann@gmail.com"));

            const signIn = await ctx.app.request("/api/auth/sign-in/username", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: "per.nordmann",
                    password: "hemmeligpassord",
                }),
            });
            expect(signIn.status).toBe(200);
            const cookie = signIn.headers
                .getSetCookie()
                .map((c) => c.split(";")[0])
                .join("; ");

            const res = await ctx.app.request("/api/auth/update-user", {
                method: "POST",
                headers: { "Content-Type": "application/json", cookie },
                body: JSON.stringify({ username: "olanord" }),
            });

            expect(res.status).toBe(400);
            const row = await userByEmail(ctx, "per.nordmann@gmail.com");
            expect(row?.username).toBe("per.nordmann");
        },
    );

    integrationTest(
        "a taken username is rejected, and naming one gets past it",
        async ({ ctx }) => {
            await signUp(ctx, {
                name: "Kari Nordmann",
                email: "kari.nordmann@gmail.com",
                password: "hemmeligpassord",
            });

            const collision = await signUp(ctx, {
                name: "Kari Andersen",
                email: "kari.nordmann@outlook.com",
                password: "hemmeligpassord",
            });
            expect(collision.status).toBe(409);
            expect(await collision.text()).toContain("opptatt");

            const named = await signUp(ctx, {
                name: "Kari Andersen",
                email: "kari.nordmann@outlook.com",
                password: "hemmeligpassord",
                username: "kari.andersen",
            });
            expect(named.status).toBe(200);

            const row = await userByEmail(ctx, "kari.nordmann@outlook.com");
            expect(row?.username).toBe("kari.andersen");
        },
    );

    integrationTest(
        "a stud address keeps its NTNU username, whatever the body asks for",
        async ({ ctx }) => {
            const res = await signUp(ctx, {
                name: "Ola Nordmann",
                email: "olanor@stud.ntnu.no",
                password: "hemmeligpassord",
                username: "someoneelse",
            });

            expect(res.status).toBe(200);
            const row = await userByEmail(ctx, "olanor@stud.ntnu.no");
            expect(row?.username).toBe("olanor");
        },
    );

    integrationTest(
        "a pending account is turned away from routes that require a member",
        async ({ ctx }) => {
            const pending = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, pending.id));

            const client = await ctx.utils.clientForUser(pending);

            const res = await client.api.user.me.settings.$get();
            expect(res.status).not.toBe(403);

            const own = await client.api.user[":id"].$get({
                param: { id: pending.id },
            });
            expect(own.status).toBe(200);

            const other = await ctx.utils.createTestUser();
            const denied = await client.api.user[":id"].$get({
                param: { id: other.id },
            });
            expect(denied.status).toBe(403);
        },
    );

    integrationTest(
        "members-only events stay hidden until the account is approved",
        async ({ ctx }) => {
            await ctx.utils.setupEventCategories();
            await ctx.utils.createTestEvent({
                title: "Internt medlemsmøte",
                visibility: "members",
            });

            const pending = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, pending.id));
            const client = await ctx.utils.clientForUser(pending);

            const res = await client.api.event.$get({ query: {} });
            expect(res.status).toBe(200);
            const body = (await res.json()) as {
                items: { title: string }[];
            };
            expect(
                body.items.some((e) => e.title === "Internt medlemsmøte"),
            ).toBe(false);
        },
    );

    integrationTest(
        "approving grants the member role and closes the queue entry",
        async ({ ctx }) => {
            await createTestingRole(ctx, {
                name: "member",
                permissions: ["events:registrations:create"],
                description: "Baseline member role",
                position: 2,
            });

            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:manage"]);
            const client = await ctx.utils.clientForUser(admin);

            const pending = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, pending.id));

            const res = await client.api.user[":id"].approve.$post({
                param: { id: pending.id },
                json: {},
            });
            expect(res.status).toBe(200);

            const [row] = await ctx.db
                .select()
                .from(schema.user)
                .where(eq(schema.user.id, pending.id));
            expect(row?.approvalStatus).toBe("approved");
            expect(row?.approvedAt).not.toBeNull();
            expect(row?.approvedBy).toBe(admin.id);
            expect(await getUserRoles(ctx, pending.id)).toContain("member");

            const again = await client.api.user[":id"].approve.$post({
                param: { id: pending.id },
                json: {},
            });
            expect(again.status).toBe(400);
        },
    );

    integrationTest("approving requires users:manage", async ({ ctx }) => {
        const caller = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(caller, ["users:view"]);
        const client = await ctx.utils.clientForUser(caller);

        const pending = await ctx.utils.createTestUser();
        await ctx.db
            .update(schema.user)
            .set({ approvalStatus: "pending" })
            .where(eq(schema.user.id, pending.id));

        const res = await client.api.user[":id"].approve.$post({
            param: { id: pending.id },
            json: {},
        });
        expect(res.status).toBe(403);
    });
});
