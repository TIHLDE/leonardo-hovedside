import { currentAcademicYear } from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("Study on a form submission", () => {
    integrationTest(
        "gives a master student their class year, not the master intake",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const master = await ctx.utils.createTestUser();

            await ctx.utils.setupGroups();
            await ctx.db.insert(schema.groupMembership).values([
                { userId: leader.id, groupSlug: "index", role: "leader" },
                { userId: master.id, groupSlug: "index", role: "member" },
            ]);

            const masterIntake = currentAcademicYear();
            const bachelorIntake = masterIntake - 3;

            await ctx.db.insert(schema.groupMembership).values([
                {
                    userId: master.id,
                    groupSlug: "digital-forretningsutvikling",
                    role: "member",
                },
                {
                    userId: master.id,
                    groupSlug: "digital-samhandling",
                    role: "member",
                },
                {
                    userId: master.id,
                    groupSlug: String(bachelorIntake),
                    role: "member",
                },
            ]);

            const programmes = await ctx.db
                .insert(schema.studyProgram)
                .values([
                    {
                        slug: "digital-forretningsutvikling",
                        feideCode: "ITBAITBEDR",
                        displayName: "Digital forretningsutvikling",
                        type: "bachelor",
                    },
                    {
                        slug: "digital-samhandling",
                        feideCode: "ITMAIKTSA",
                        displayName: "Digital transformasjon",
                        type: "master",
                    },
                ])
                .returning({
                    id: schema.studyProgram.id,
                    slug: schema.studyProgram.slug,
                });

            const idOf = (slug: string) =>
                programmes.find((p) => p.slug === slug)!.id;

            await ctx.db.insert(schema.studyProgramMembership).values([
                {
                    userId: master.id,
                    studyProgramId: idOf("digital-forretningsutvikling"),
                    startYear: bachelorIntake,
                    startYearSource: "feide",
                    feideActive: false,
                },
                {
                    userId: master.id,
                    studyProgramId: idOf("digital-samhandling"),
                    startYear: masterIntake,
                    startYearSource: "derived",
                    feideActive: true,
                },
            ]);

            const leaderClient = await ctx.utils.clientForUser(leader);
            const masterClient = await ctx.utils.clientForUser(master);

            const createResponse = await leaderClient.api.groups[
                ":slug"
            ].forms.$post({
                param: { slug: "index" },
                json: {
                    title: "Påmelding",
                    template: false,
                    group: "index",
                    can_submit_multiple: false,
                    is_open_for_submissions: true,
                    only_for_group_members: false,
                    fields: [
                        {
                            title: "Hva heter du?",
                            type: "text_answer",
                            required: true,
                            order: 0,
                        },
                    ],
                },
            });
            expect(createResponse.status).toBe(201);
            const form = await createResponse.json();
            const field = form.fields?.[0];
            expect(field).toBeDefined();

            const submitResponse = await masterClient.api.forms[
                ":formId"
            ].submissions.$post({
                param: { formId: form.id! },
                json: {
                    answers: [
                        {
                            field: { id: field?.id as string },
                            answer_text: "Kari",
                        },
                    ],
                },
            });
            expect(submitResponse.status).toBe(201);

            const listResponse = await leaderClient.api.forms[
                ":formId"
            ].submissions.$get({ param: { formId: form.id! } });
            expect(listResponse.status).toBe(200);
            const submissions = await listResponse.json();

            expect(submissions).toHaveLength(1);
            expect(submissions[0]?.user).toMatchObject({
                study_program: "Digital transformasjon",
                class_year: 4,
            });

            const mineResponse = await masterClient.api.forms[
                ":formId"
            ].submissions.me.$get({ param: { formId: form.id! } });
            expect(mineResponse.status).toBe(200);
            const mine = await mineResponse.json();
            expect(mine[0]?.user).toMatchObject({ class_year: 4 });

            const oneResponse = await leaderClient.api.forms[
                ":formId"
            ].submissions[":id"].$get({
                param: { formId: form.id!, id: submissions[0]?.id as string },
            });
            expect(oneResponse.status).toBe(200);
            const one = await oneResponse.json();
            expect(one.user).toMatchObject({ class_year: 4 });
        },
    );

    integrationTest(
        "skiller den som er ferdig fra den vi ikke vet noe om",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const alumnus = await ctx.utils.createTestUser();
            const outsider = await ctx.utils.createTestUser();

            await ctx.utils.setupGroups();
            await ctx.db.insert(schema.groupMembership).values([
                { userId: leader.id, groupSlug: "index", role: "leader" },
                { userId: alumnus.id, groupSlug: "index", role: "member" },
                { userId: outsider.id, groupSlug: "index", role: "member" },
            ]);

            await ctx.db.insert(schema.groupMembership).values([
                {
                    userId: alumnus.id,
                    groupSlug: "dataingenir",
                    role: "member",
                },
                {
                    userId: alumnus.id,
                    groupSlug: String(currentAcademicYear() - 4),
                    role: "member",
                },
            ]);

            const leaderClient = await ctx.utils.clientForUser(leader);
            const createResponse = await leaderClient.api.groups[
                ":slug"
            ].forms.$post({
                param: { slug: "index" },
                json: {
                    title: "Bli medlem",
                    template: false,
                    group: "index",
                    can_submit_multiple: false,
                    is_open_for_submissions: true,
                    only_for_group_members: false,
                    fields: [
                        {
                            title: "Hvorfor?",
                            type: "text_answer",
                            required: true,
                            order: 0,
                        },
                    ],
                },
            });
            expect(createResponse.status).toBe(201);
            const form = await createResponse.json();
            const fieldId = form.fields?.[0]?.id as string;

            for (const user of [alumnus, outsider]) {
                const client = await ctx.utils.clientForUser(user);
                const res = await client.api.forms[":formId"].submissions.$post(
                    {
                        param: { formId: form.id! },
                        json: {
                            answers: [
                                {
                                    field: { id: fieldId },
                                    answer_text: "Diskgolf",
                                },
                            ],
                        },
                    },
                );
                expect(res.status).toBe(201);
            }

            const listResponse = await leaderClient.api.forms[
                ":formId"
            ].submissions.$get({ param: { formId: form.id! } });
            expect(listResponse.status).toBe(200);
            const byUser = new Map(
                (await listResponse.json()).map((s) => [s.user.id, s.user]),
            );

            expect(byUser.get(alumnus.id)).toMatchObject({
                study_program: "Dataingeniør",
                class_year: null,
                is_alumni: true,
            });

            expect(byUser.get(outsider.id)).toMatchObject({
                study_program: null,
                class_year: null,
                is_alumni: false,
            });
        },
    );
});
