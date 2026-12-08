import { currentAcademicYear } from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("Klassetrinn i admin-listene", () => {
    integrationTest(
        "gir masterstudenten 4. klasse, ikke masteropptaket regnet som kull",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(admin, ["users:view"]);
            const master = await ctx.utils.createTestUser();

            await ctx.utils.setupGroups();

            const masterIntake = currentAcademicYear();
            const bachelorIntake = masterIntake - 3;

            await ctx.db.insert(schema.groupMembership).values([
                { userId: master.id, groupSlug: "index", role: "member" },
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

            const client = await ctx.utils.clientForUser(admin);

            const usersResponse = await client.api.user.$get({ query: {} });
            expect(usersResponse.status).toBe(200);
            const users = await usersResponse.json();
            const listed = users.items.find((item) => item.id === master.id);
            expect(listed).toMatchObject({
                studyProgram: "Digital transformasjon",
                studyStartYear: masterIntake,
                classYear: 4,
                isAlumni: false,
            });

            const membersResponse = await client.api.groups[
                ":groupSlug"
            ].members.$get({ param: { groupSlug: "index" } });
            expect(membersResponse.status).toBe(200);
            const members = await membersResponse.json();
            const member = members.find((m) => m.user.id === master.id);
            expect(member?.user).toMatchObject({
                studyStartYear: masterIntake,
                classYear: 4,
                isAlumni: false,
            });
        },
    );
});
