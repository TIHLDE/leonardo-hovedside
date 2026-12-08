import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("group-scoped forms access", () => {
    integrationTest(
        "a member holding the group's «Spørreskjema» can read and manage its form",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const helper = await ctx.utils.createTestUser();
            const outsider = await ctx.utils.createTestUser();

            const group = await ctx.utils.createTestGroup({
                slug: "forms-scope-eier",
            });
            const otherGroup = await ctx.utils.createTestGroup({
                slug: "forms-scope-andre",
            });

            await ctx.db
                .update(schema.group)
                .set({ memberPermissions: ["forms:create", "forms:manage"] })
                .where(eq(schema.group.slug, group.slug));

            await ctx.db.insert(schema.groupMembership).values([
                { userId: leader.id, groupSlug: group.slug, role: "leader" },
                { userId: helper.id, groupSlug: group.slug, role: "member" },
                {
                    userId: outsider.id,
                    groupSlug: otherGroup.slug,
                    role: "leader",
                },
            ]);

            const helperClient = await ctx.utils.clientForUser(helper);
            const outsiderClient = await ctx.utils.clientForUser(outsider);

            const created = await helperClient.api.groups[":slug"].forms.$post({
                param: { slug: group.slug },
                json: {
                    title: "Opptak",
                    description: "Søknad",
                    template: false,
                    group: group.slug,
                    can_submit_multiple: false,
                    is_open_for_submissions: true,
                    only_for_group_members: false,
                    fields: [
                        {
                            title: "Hvorfor søker du?",
                            type: "text_answer",
                            required: true,
                            order: 0,
                        },
                    ],
                },
            });
            expect(created.status).toBe(201);
            const form = await created.json();
            const formId = form.id!;
            const fieldId = form.fields?.[0]?.id!;

            const applicant = await ctx.utils.createTestUser();
            const applicantClient = await ctx.utils.clientForUser(applicant);
            const submitted = await applicantClient.api.forms[
                ":formId"
            ].submissions.$post({
                param: { formId },
                json: {
                    answers: [
                        {
                            field: { id: fieldId },
                            answer_text: "Fordi jeg vil",
                        },
                    ],
                },
            });
            expect(submitted.status).toBe(201);

            const listed = await helperClient.api.forms[
                ":formId"
            ].submissions.$get({ param: { formId } });
            expect(listed.status).toBe(200);
            expect(await listed.json()).toHaveLength(1);

            const stats = await helperClient.api.forms[":id"].statistics.$get({
                param: { id: formId },
            });
            expect(stats.status).toBe(200);

            const denied = await outsiderClient.api.forms[
                ":formId"
            ].submissions.$get({ param: { formId } });
            expect(denied.status).toBe(403);
        },
        500_000,
    );

    integrationTest(
        "the arranging group can open the evaluation of its own event",
        async ({ ctx }) => {
            const arranger = await ctx.utils.createTestUser();
            const outsider = await ctx.utils.createTestUser();

            const group = await ctx.utils.createTestGroup({
                slug: "eval-scope-arrangor",
            });
            const otherGroup = await ctx.utils.createTestGroup({
                slug: "eval-scope-andre",
            });

            await ctx.db
                .update(schema.group)
                .set({ memberPermissions: ["events:update", "events:manage"] })
                .where(eq(schema.group.slug, group.slug));
            await ctx.db
                .update(schema.group)
                .set({ memberPermissions: ["events:update", "events:manage"] })
                .where(eq(schema.group.slug, otherGroup.slug));

            await ctx.db.insert(schema.groupMembership).values([
                { userId: arranger.id, groupSlug: group.slug, role: "member" },
                {
                    userId: outsider.id,
                    groupSlug: otherGroup.slug,
                    role: "member",
                },
            ]);

            await ctx.utils.setupEventCategories();
            const event = await ctx.utils.createTestEvent({
                organizerGroupSlug: group.slug,
            });

            const arrangerClient = await ctx.utils.clientForUser(arranger);
            const outsiderClient = await ctx.utils.clientForUser(outsider);

            const created = await arrangerClient.api.event[
                ":eventId"
            ].forms.$post({
                param: { eventId: event.id },
                json: {
                    title: "Evaluering",
                    description: "Etter arrangementet",
                    type: "evaluation",
                    event: event.id,
                    template: false,
                    fields: [
                        {
                            title: "Hvordan var det?",
                            type: "text_answer",
                            required: true,
                            order: 0,
                        },
                    ],
                },
            });
            expect(created.status).toBe(201);

            const opened = await arrangerClient.api.event[":eventId"].forms[
                ":type"
            ].$get({ param: { eventId: event.id, type: "evaluation" } });
            expect(opened.status).toBe(200);

            const denied = await outsiderClient.api.event[":eventId"].forms[
                ":type"
            ].$get({ param: { eventId: event.id, type: "evaluation" } });
            expect(denied.status).toBe(403);
        },
        500_000,
    );

    integrationTest(
        "a scoped «Spørreskjema» grant sees the group's closed forms in the list",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const helper = await ctx.utils.createTestUser();
            const plainMember = await ctx.utils.createTestUser();

            const group = await ctx.utils.createTestGroup({
                slug: "forms-liste-eier",
            });

            await ctx.db.insert(schema.groupMembership).values([
                { userId: leader.id, groupSlug: group.slug, role: "leader" },
                { userId: helper.id, groupSlug: group.slug, role: "member" },
                {
                    userId: plainMember.id,
                    groupSlug: group.slug,
                    role: "member",
                },
            ]);

            await ctx.db.insert(schema.userPermission).values({
                userId: helper.id,
                permission: "forms:manage",
                scope: `group:${group.slug}`,
            });

            const leaderClient = await ctx.utils.clientForUser(leader);
            const helperClient = await ctx.utils.clientForUser(helper);
            const memberClient = await ctx.utils.clientForUser(plainMember);

            const created = await leaderClient.api.groups[":slug"].forms.$post({
                param: { slug: group.slug },
                json: {
                    title: "Opptak som er stengt",
                    description: "Ferdig",
                    template: false,
                    group: group.slug,
                    can_submit_multiple: false,
                    is_open_for_submissions: false,
                    only_for_group_members: false,
                    fields: [
                        {
                            title: "Hvorfor søker du?",
                            type: "text_answer",
                            required: true,
                            order: 0,
                        },
                    ],
                },
            });
            expect(created.status).toBe(201);

            const forHelper = await helperClient.api.groups[":slug"].forms.$get(
                { param: { slug: group.slug } },
            );
            expect(forHelper.status).toBe(200);
            expect(await forHelper.json()).toHaveLength(1);

            const forMember = await memberClient.api.groups[":slug"].forms.$get(
                { param: { slug: group.slug } },
            );
            expect(forMember.status).toBe(200);
            expect(await forMember.json()).toHaveLength(0);
        },
        500_000,
    );
});
