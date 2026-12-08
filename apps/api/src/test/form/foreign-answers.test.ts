import { schema } from "@leonardo/db";
import { describe, expect, it } from "vitest";
import { csvCell } from "~/routes/form/submission/download";
import { integrationTest } from "~/test/config/integration";

const openForm = (title: string) => ({
    title,
    template: false,
    group: "webba",
    can_submit_multiple: true,
    is_open_for_submissions: true,
    only_for_group_members: false,
    fields: [
        {
            title: "Hva synes du?",
            type: "text_answer" as const,
            required: false,
            order: 0,
        },
    ],
});

describe("answers must belong to the form", () => {
    integrationTest(
        "an answer pointing at another form's field is refused",
        async ({ ctx }) => {
            const leader = await ctx.utils.createTestUser();
            const member = await ctx.utils.createTestUser();
            await ctx.utils.setupGroups();
            await ctx.db.insert(schema.groupMembership).values([
                { userId: leader.id, groupSlug: "webba", role: "leader" },
                { userId: member.id, groupSlug: "webba", role: "member" },
            ]);
            const leaderClient = await ctx.utils.clientForUser(leader);
            const memberClient = await ctx.utils.clientForUser(member);

            const create = async (title: string) => {
                const response = await leaderClient.api.groups[
                    ":slug"
                ].forms.$post({
                    param: { slug: "webba" },
                    json: openForm(title),
                });
                expect(response.status).toBe(201);
                return response.json();
            };
            const target = await create("Mål");
            const other = await create("Annet");

            const response = await memberClient.api.forms[
                ":formId"
            ].submissions.$post({
                param: { formId: target.id! },
                json: {
                    answers: [
                        {
                            field: { id: other.fields?.[0]?.id! },
                            answer_text: "Feil skjema",
                        },
                    ],
                },
            });
            expect(response.status).toBe(400);

            const ok = await memberClient.api.forms[
                ":formId"
            ].submissions.$post({
                param: { formId: target.id! },
                json: {
                    answers: [
                        {
                            field: { id: target.fields?.[0]?.id! },
                            answer_text: "Riktig skjema",
                        },
                    ],
                },
            });
            expect(ok.status).toBe(201);
        },
        500_000,
    );
});

describe("csvCell", () => {
    it("quotes embedded quotes and neutralises formulas", () => {
        expect(csvCell('si "hei"')).toBe('"si ""hei"""');
        expect(csvCell("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
        expect(csvCell("@SUM(1)")).toBe(`"'@SUM(1)"`);
        expect(csvCell("vanlig")).toBe('"vanlig"');
    });
});
