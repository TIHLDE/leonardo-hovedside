import { assignUserRole, createTestingRole } from "@leonardo/auth/roles";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("role assignment cannot escalate", () => {
    integrationTest("refuses to assign a role to yourself", async ({ ctx }) => {
        const caller = await ctx.utils.createTestUser();
        await createTestingRole(ctx, {
            name: "rolleforvalter",
            permissions: ["roles:assign"],
            position: 10,
        });
        await assignUserRole(ctx, caller.id, "rolleforvalter");
        const target = await createTestingRole(ctx, {
            name: "tom-rolle",
            permissions: [],
            position: 5,
        });
        const client = await ctx.utils.clientForUser(caller);

        const res = await client.api.roles[":roleId"].users.$post({
            param: { roleId: String(target.id) },
            json: { userId: caller.id },
        });
        expect(res.status).toBe(403);
    });

    integrationTest(
        "refuses a role carrying a permission the caller lacks",
        async ({ ctx }) => {
            const caller = await ctx.utils.createTestUser();
            const other = await ctx.utils.createTestUser();
            await createTestingRole(ctx, {
                name: "rolleforvalter",
                permissions: ["roles:assign"],
                position: 10,
            });
            await assignUserRole(ctx, caller.id, "rolleforvalter");
            const powerful = await createTestingRole(ctx, {
                name: "sletter",
                permissions: ["users:delete"],
                position: 5,
            });
            const harmless = await createTestingRole(ctx, {
                name: "ufarlig",
                permissions: ["roles:assign"],
                position: 4,
            });
            const client = await ctx.utils.clientForUser(caller);

            const denied = await client.api.roles[":roleId"].users.$post({
                param: { roleId: String(powerful.id) },
                json: { userId: other.id },
            });
            expect(denied.status).toBe(403);

            const allowed = await client.api.roles[":roleId"].users.$post({
                param: { roleId: String(harmless.id) },
                json: { userId: other.id },
            });
            expect(allowed.status).toBe(200);
        },
    );
});

describe("user administration respects role rank", () => {
    integrationTest(
        "an admin cannot delete, deactivate or edit someone ranked above them",
        async ({ ctx }) => {
            await ctx.utils.setupGroups();
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, [
                "users:delete",
                "users:manage",
            ]);
            const superior = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(superior, ["root"]);
            const client = await ctx.utils.clientForUser(admin);
            const param = { id: superior.id };

            const responses = await Promise.all([
                client.api.user[":id"].$delete({ param }),
                client.api.user[":id"].status.$patch({
                    param,
                    json: { isActive: false },
                }),
                client.api.user[":id"]["baseline-role"].$patch({
                    param,
                    json: { role: "alumni" },
                }),
                client.api.user[":id"].study.$patch({
                    param,
                    json: { studyProgramSlug: null },
                }),
                client.api.user[":id"]["study-year"].$patch({
                    param,
                    json: { startYear: null },
                }),
                client.api.user[":id"].allergies.$put({
                    param,
                    json: { allergies: [] },
                }),
            ]);

            expect(responses.map((r) => r.status)).toEqual([
                403, 403, 403, 403, 403, 403,
            ]);
            expect(
                await ctx.db.query.user.findFirst({
                    where: { id: superior.id },
                    columns: { banned: true },
                }),
            ).toMatchObject({ banned: false });
        },
    );

    integrationTest(
        "an admin can still manage an ordinary member",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:delete"]);
            const member = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(admin);

            const res = await client.api.user[":id"].$delete({
                param: { id: member.id },
            });
            expect(res.status).toBe(204);
        },
    );
});

describe("api keys cannot carry more than their creator holds", () => {
    integrationTest(
        "refuses to create or widen a key with a permission the caller lacks",
        async ({ ctx }) => {
            const caller = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(caller, [
                "api-keys:create",
                "api-keys:update",
                "users:view",
            ]);
            const client = await ctx.utils.clientForUser(caller);

            const rootKey = await client.api["api-keys"].$post({
                json: {
                    name: "Rotnøkkel",
                    description: "Skal avvises",
                    permissions: ["root"],
                },
            });
            expect(rootKey.status).toBe(403);

            const created = await client.api["api-keys"].$post({
                json: {
                    name: "Lesenøkkel",
                    description: "Kan bare lese",
                    permissions: ["users:view"],
                },
            });
            expect(created.status).toBe(201);
            const { id } = await created.json();

            const widened = await client.api["api-keys"][":id"].$patch({
                param: { id },
                json: { permissions: ["users:view", "users:create"] },
            });
            expect(widened.status).toBe(403);
        },
    );
});

describe("member lists for visitors", () => {
    integrationTest(
        "study and cohort groups need an approved member",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            const pending = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, pending.id));
            const study = await ctx.utils.createTestGroup({
                slug: "et-kull",
                type: "STUDYYEAR",
            });
            await ctx.db.insert(schema.groupMembership).values({
                userId: member.id,
                groupSlug: study.slug,
                role: "member",
            });
            const param = { groupSlug: study.slug };

            const anonymous = ctx.utils.client();
            expect(
                (
                    await anonymous.api.groups[":groupSlug"].members.$get({
                        param,
                    })
                ).status,
            ).toBe(401);
            expect(
                (
                    await anonymous.api.groups[
                        ":groupSlug"
                    ].members.history.$get({ param })
                ).status,
            ).toBe(401);

            const pendingClient = await ctx.utils.clientForUser(pending);
            expect(
                (
                    await pendingClient.api.groups[":groupSlug"].members.$get({
                        param,
                    })
                ).status,
            ).toBe(403);

            const memberClient = await ctx.utils.clientForUser(member);
            const listed = await memberClient.api.groups[
                ":groupSlug"
            ].members.$get({ param });
            expect(listed.status).toBe(200);
            expect(await listed.json()).toHaveLength(1);
        },
    );

    integrationTest(
        "visitors see names on a committee but not usernames or study",
        async ({ ctx }) => {
            const member = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ username: "brukernavn" })
                .where(eq(schema.user.id, member.id));
            const committee = await ctx.utils.createTestGroup({
                slug: "en-komite",
            });
            await ctx.db.insert(schema.groupMembership).values({
                userId: member.id,
                groupSlug: committee.slug,
                role: "member",
            });
            const param = { groupSlug: committee.slug };

            const anonymous = ctx.utils.client();
            const res = await anonymous.api.groups[":groupSlug"].members.$get({
                param,
            });
            expect(res.status).toBe(200);
            const [row] = await res.json();
            expect(row?.user).toMatchObject({
                name: member.name,
                username: null,
                studyProgram: null,
                studyStartYear: null,
                classYear: null,
            });

            const memberClient = await ctx.utils.clientForUser(member);
            const own = await memberClient.api.groups[
                ":groupSlug"
            ].members.$get({ param });
            const [ownRow] = await own.json();
            expect(ownRow?.user.username).toBe("brukernavn");
        },
    );
});

describe("news reactions for visitors", () => {
    integrationTest(
        "visitors get the reactions without who gave them",
        async ({ ctx }) => {
            const reactor = await ctx.utils.createTestUser();
            const [article] = await ctx.db
                .insert(schema.news)
                .values({
                    title: "Nyhet",
                    header: "Ingress",
                    body: "Tekst",
                    emojisAllowed: true,
                })
                .returning();
            if (!article) throw new Error("no article");
            await ctx.db.insert(schema.newsReaction).values({
                userId: reactor.id,
                newsId: article.id,
                emoji: "❤️",
            });
            const param = { id: article.id };

            const anonymous = ctx.utils.client();
            const publicRes = await anonymous.api.news[":id"].$get({ param });
            expect(publicRes.status).toBe(200);
            const publicBody = await publicRes.json();
            expect(publicBody.reactions).toHaveLength(1);
            expect(publicBody.reactions[0]).toMatchObject({
                emoji: "❤️",
                userId: null,
                user: null,
            });

            const memberClient = await ctx.utils.clientForUser(reactor);
            const memberBody = await (
                await memberClient.api.news[":id"].$get({ param })
            ).json();
            expect(memberBody.reactions[0]?.user?.id).toBe(reactor.id);
        },
    );
});

describe("event contact details", () => {
    integrationTest(
        "a pending account does not get the contact e-mail or contact info",
        async ({ ctx }) => {
            await ctx.utils.setupEventCategories();
            const contact = await ctx.utils.createTestUser();
            const pending = await ctx.utils.createTestUser();
            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, pending.id));
            const event = await ctx.utils.createTestEvent({
                contactPersonId: contact.id,
                contactInfo: "Ring vakttelefonen",
            });

            const pendingClient = await ctx.utils.clientForUser(pending);
            const res = await pendingClient.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(res.status).toBe(200);
            expect(await res.json()).toMatchObject({
                contactPerson: { email: null },
                contactInfo: null,
            });

            const contactClient = await ctx.utils.clientForUser(contact);
            const own = await contactClient.api.event[":eventId"].$get({
                param: { eventId: event.id },
            });
            expect(await own.json()).toMatchObject({
                contactPerson: { email: contact.email },
                contactInfo: "Ring vakttelefonen",
            });
        },
    );
});
