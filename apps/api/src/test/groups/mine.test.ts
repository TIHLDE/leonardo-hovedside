import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("list my groups", () => {
    integrationTest(
        "returns 401 for unauthenticated requests",
        async ({ ctx }) => {
            const response = await ctx.app.request("/api/groups/mine");

            expect(response.status).toBe(401);
        },
        500_000,
    );

    integrationTest(
        "returns empty array for users with no group memberships",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);

            await ctx.utils.createTestGroup({
                slug: "some-group",
                name: "Some Group",
            });

            const response = await client.api.groups.mine.$get();

            expect(response.status).toBe(200);

            const json = await response.json();
            expect(Array.isArray(json)).toBe(true);
            expect(json.length).toBe(0);
        },
        500_000,
    );

    integrationTest(
        "returns correct groups with membership info",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);

            const group1 = await ctx.utils.createTestGroup({
                slug: "my-group-1",
                name: "My Group 1",
                description: "First group description",
            });
            const group2 = await ctx.utils.createTestGroup({
                slug: "my-group-2",
                name: "My Group 2",
                description: "Second group description",
            });

            await ctx.db.insert(schema.groupMembership).values([
                {
                    userId: user.id,
                    groupSlug: group1.slug,
                    role: "member",
                },
                {
                    userId: user.id,
                    groupSlug: group2.slug,
                    role: "leader",
                },
            ]);

            const response = await client.api.groups.mine.$get();

            expect(response.status).toBe(200);

            const json = await response.json();
            expect(Array.isArray(json)).toBe(true);
            expect(json.length).toBe(2);

            const returnedGroup1 = json.find((g) => g.slug === "my-group-1");
            expect(returnedGroup1).toBeDefined();
            expect(returnedGroup1?.name).toBe("My Group 1");
            expect(returnedGroup1?.description).toBe("First group description");
            expect(returnedGroup1?.membership).toBeDefined();
            expect(returnedGroup1?.membership.role).toBe("member");
            expect(returnedGroup1?.membership.joinedAt).toBeDefined();
            expect(returnedGroup1?.membership.updatedAt).toBeDefined();

            const returnedGroup2 = json.find((g) => g.slug === "my-group-2");
            expect(returnedGroup2).toBeDefined();
            expect(returnedGroup2?.name).toBe("My Group 2");
            expect(returnedGroup2?.membership.role).toBe("leader");
        },
        500_000,
    );

    integrationTest(
        "returns groups ordered alphabetically by name",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);

            const groupC = await ctx.utils.createTestGroup({
                slug: "group-c",
                name: "Charlie Group",
            });
            const groupA = await ctx.utils.createTestGroup({
                slug: "group-a",
                name: "Alpha Group",
            });
            const groupB = await ctx.utils.createTestGroup({
                slug: "group-b",
                name: "Bravo Group",
            });

            await ctx.db.insert(schema.groupMembership).values([
                { userId: user.id, groupSlug: groupC.slug, role: "member" },
                { userId: user.id, groupSlug: groupA.slug, role: "member" },
                { userId: user.id, groupSlug: groupB.slug, role: "member" },
            ]);

            const response = await client.api.groups.mine.$get();

            expect(response.status).toBe(200);

            const json = await response.json();
            expect(json.length).toBe(3);

            expect(json[0]?.name).toBe("Alpha Group");
            expect(json[1]?.name).toBe("Bravo Group");
            expect(json[2]?.name).toBe("Charlie Group");
        },
        500_000,
    );

    integrationTest(
        "does not return groups user is not a member of",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);

            const otherUser = await ctx.auth.api.createUser({
                body: {
                    email: "other@test.com",
                    name: "Other User",
                    password: "test123!",
                },
            });

            const myGroup = await ctx.utils.createTestGroup({
                slug: "my-only-group",
                name: "My Only Group",
            });
            const otherGroup = await ctx.utils.createTestGroup({
                slug: "other-group",
                name: "Other Group",
            });

            await ctx.db.insert(schema.groupMembership).values({
                userId: user.id,
                groupSlug: myGroup.slug,
                role: "member",
            });

            await ctx.db.insert(schema.groupMembership).values({
                userId: otherUser.user.id,
                groupSlug: otherGroup.slug,
                role: "member",
            });

            const response = await client.api.groups.mine.$get();

            expect(response.status).toBe(200);

            const json = await response.json();
            expect(json.length).toBe(1);
            expect(json[0]?.slug).toBe("my-only-group");

            const slugs = json.map((g) => g.slug);
            expect(slugs).not.toContain("other-group");
        },
        500_000,
    );
});
