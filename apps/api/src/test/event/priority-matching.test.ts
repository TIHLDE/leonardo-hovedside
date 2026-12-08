import { describe, expect, it } from "vitest";
import {
    computeUserClassYear,
    findSupersededStudySlugs,
    isUserPrioritized,
} from "~/lib/event/priority";

const AUTUMN_2026 = new Date("2026-10-01T12:00:00Z");
const SPRING_2026 = new Date("2026-03-01T12:00:00Z");

function cohort(year: number) {
    return { slug: String(year), name: String(year), type: "STUDYYEAR" };
}

const BACHELOR = { slug: "dataingenir", name: "Dataingeniør", type: "STUDY" };
const MASTER = {
    slug: "digital-samhandling",
    name: "Digital transformasjon",
    type: "STUDY",
};

describe("computeUserClassYear", () => {
    it("places a member on the class level their cohort implies", () => {
        expect(
            computeUserClassYear([BACHELOR, cohort(2026)], AUTUMN_2026),
        ).toBe(1);
        expect(
            computeUserClassYear([BACHELOR, cohort(2025)], AUTUMN_2026),
        ).toBe(2);
        expect(
            computeUserClassYear([BACHELOR, cohort(2024)], AUTUMN_2026),
        ).toBe(3);
    });

    it("rolls over in August, not in January", () => {
        expect(
            computeUserClassYear([BACHELOR, cohort(2025)], SPRING_2026),
        ).toBe(1);
        expect(
            computeUserClassYear(
                [BACHELOR, cohort(2025)],
                new Date("2026-07-31T12:00:00Z"),
            ),
        ).toBe(1);
        expect(
            computeUserClassYear(
                [BACHELOR, cohort(2025)],
                new Date("2026-08-01T12:00:00Z"),
            ),
        ).toBe(2);
    });

    it("returns null for a member with no cohort at all", () => {
        expect(computeUserClassYear([BACHELOR], AUTUMN_2026)).toBeNull();
        expect(computeUserClassYear([], AUTUMN_2026)).toBeNull();
    });

    it("returns null for alumni, so they match no class-level pool", () => {
        expect(
            computeUserClassYear([BACHELOR, cohort(2019)], AUTUMN_2026),
        ).toBeNull();
    });

    it("stops counting a bachelor at three years, not five", () => {
        expect(
            computeUserClassYear([BACHELOR, cohort(2023)], AUTUMN_2026),
        ).toBeNull();
        expect(
            computeUserClassYear([BACHELOR, cohort(2022)], AUTUMN_2026),
        ).toBeNull();

        expect(
            computeUserClassYear([BACHELOR, cohort(2024)], AUTUMN_2026),
        ).toBe(3);
    });

    it("uses the master's own intake when we have it", () => {
        const master = { ...MASTER, isMaster: true, startYear: 2026 };
        expect(computeUserClassYear([master, cohort(2023)], AUTUMN_2026)).toBe(
            4,
        );

        const secondYear = { ...MASTER, isMaster: true, startYear: 2025 };
        expect(
            computeUserClassYear([secondYear, cohort(2022)], AUTUMN_2026),
        ).toBe(5);
    });

    it("still reads the cohort group when the master has no year of its own", () => {
        expect(computeUserClassYear([MASTER, cohort(2023)], AUTUMN_2026)).toBe(
            4,
        );
    });

    it("puts a master's first year on 4. klasse, not 1.", () => {
        expect(computeUserClassYear([MASTER, cohort(2026)], AUTUMN_2026)).toBe(
            4,
        );
        expect(computeUserClassYear([MASTER, cohort(2025)], AUTUMN_2026)).toBe(
            5,
        );
    });

    it("keeps a bachelor-then-master member on the master's class levels", () => {
        const groups = [BACHELOR, MASTER, cohort(2023), cohort(2026)];
        expect(computeUserClassYear(groups, AUTUMN_2026)).toBe(4);
    });

    it("reads a master cohort that never got its own intake year", () => {
        expect(computeUserClassYear([MASTER, cohort(2023)], AUTUMN_2026)).toBe(
            4,
        );
    });
});

describe("findSupersededStudySlugs", () => {
    const study = (slug: string, feideActive: boolean | null) => ({
        slug,
        name: slug,
        type: "STUDY",
        isStudyProgramme: true,
        feideActive,
    });

    it("names the programme Feide reported over, once another is running", () => {
        expect(
            findSupersededStudySlugs([
                study("digital-infrastruktur-og-cybersikkerhet", false),
                study("digital-samhandling", true),
            ]),
        ).toEqual(new Set(["digital-infrastruktur-og-cybersikkerhet"]));
    });

    it("says nothing about a lone inactive programme", () => {
        expect(findSupersededStudySlugs([study("dataingenir", false)])).toEqual(
            new Set(),
        );
    });

    it("says nothing about a programme never checked against Feide", () => {
        expect(
            findSupersededStudySlugs([
                study("dataingenir", null),
                study("digital-samhandling", true),
            ]),
        ).toEqual(new Set());
        expect(findSupersededStudySlugs([])).toEqual(new Set());
    });

    it("names every programme that is over, not just the newest", () => {
        expect(
            findSupersededStudySlugs([
                study("digital-forretningsutvikling", false),
                study("digital-infrastruktur-og-cybersikkerhet", false),
                study("digital-samhandling", true),
            ]),
        ).toEqual(
            new Set([
                "digital-forretningsutvikling",
                "digital-infrastruktur-og-cybersikkerhet",
            ]),
        );
    });

    it("never names the programme the member is actually on", () => {
        expect(
            findSupersededStudySlugs([
                study("dataingenir", true),
                study("informasjonsbehandling", false),
            ]),
        ).toEqual(new Set(["informasjonsbehandling"]));
    });

    it("leaves cohort groups out of it", () => {
        expect(
            findSupersededStudySlugs([
                cohort(2023),
                study("dataingenir", false),
                study("digital-samhandling", true),
            ]),
        ).toEqual(new Set(["dataingenir"]));
    });

    it("leaves a member enrolled on two programmes at once alone", () => {
        expect(
            findSupersededStudySlugs([
                study("dataingenir", true),
                study("digital-infrastruktur-og-cybersikkerhet", true),
            ]),
        ).toEqual(new Set());
    });

    it("ignores groups that are not study programmes", () => {
        expect(
            findSupersededStudySlugs([
                { slug: "webba", name: "Webba", type: "SUBGROUP" },
                study("dataingenir", false),
                study("digital-samhandling", true),
            ]),
        ).toEqual(new Set(["dataingenir"]));
    });
});

describe("isUserPrioritized", () => {
    const base = {
        strikeCount: 0,
        enforcesPreviousStrikes: false,
        isNamedIndividually: false,
    };

    const withPools = (
        pools: Array<{ groupSlug: string | null; classYear: number | null }>,
    ) => ({ pools, priorityUsers: [] });

    it("matches a group-only pool on membership alone", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["webba"]),
                userClassYear: null,
                event: withPools([{ groupSlug: "webba", classYear: null }]),
            }),
        ).toBe(true);
    });

    it("matches a class-only pool regardless of groups", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(),
                userClassYear: 2,
                event: withPools([{ groupSlug: null, classYear: 2 }]),
            }),
        ).toBe(true);
    });

    it("does not match a neighbouring class level", () => {
        for (const classYear of [1, 3]) {
            expect(
                isUserPrioritized({
                    ...base,
                    userGroupSlugs: new Set(),
                    userClassYear: 2,
                    event: withPools([{ groupSlug: null, classYear }]),
                }),
            ).toBe(false);
        }
    });

    it("requires both criteria when a pool sets both", () => {
        const pool = [{ groupSlug: "digital-samhandling", classYear: 4 }];

        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["digital-samhandling"]),
                userClassYear: 4,
                event: withPools(pool),
            }),
        ).toBe(true);

        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["digital-samhandling"]),
                userClassYear: 5,
                event: withPools(pool),
            }),
        ).toBe(false);

        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["dataingenir"]),
                userClassYear: 4,
                event: withPools(pool),
            }),
        ).toBe(false);
    });

    it("treats pools as alternatives", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["webba"]),
                userClassYear: null,
                event: withPools([
                    { groupSlug: null, classYear: 1 },
                    { groupSlug: "webba", classYear: null },
                ]),
            }),
        ).toBe(true);
    });

    it("never matches an empty pool", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(),
                userClassYear: null,
                event: withPools([{ groupSlug: null, classYear: null }]),
            }),
        ).toBe(false);
    });

    it("stops giving a study pool to someone who left that study", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set([
                    "digital-infrastruktur-og-cybersikkerhet",
                    "digital-samhandling",
                ]),
                userClassYear: 4,
                supersededStudySlugs: new Set([
                    "digital-infrastruktur-og-cybersikkerhet",
                ]),
                event: withPools([
                    {
                        groupSlug: "digital-infrastruktur-og-cybersikkerhet",
                        classYear: null,
                    },
                ]),
            }),
        ).toBe(false);
    });

    it("still gives them the pool for the study they are on now", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set([
                    "digital-infrastruktur-og-cybersikkerhet",
                    "dataingenir",
                ]),
                userClassYear: 2,
                supersededStudySlugs: new Set([
                    "digital-infrastruktur-og-cybersikkerhet",
                ]),
                event: withPools([
                    { groupSlug: "dataingenir", classYear: null },
                ]),
            }),
        ).toBe(true);
    });

    it("leaves every other kind of group asking only about membership", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["webba", "dataingenir"]),
                userClassYear: null,
                supersededStudySlugs: new Set(["dataingenir"]),
                event: withPools([{ groupSlug: "webba", classYear: null }]),
            }),
        ).toBe(true);
    });

    it("keeps a named individual named, whatever they study now", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["dataingenir"]),
                userClassYear: null,
                supersededStudySlugs: new Set(["dataingenir"]),
                event: withPools([
                    { groupSlug: "dataingenir", classYear: null },
                ]),
                isNamedIndividually: true,
            }),
        ).toBe(true);
    });

    it("prioritizes on membership alone when nothing is known to be over", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["dataingenir"]),
                userClassYear: null,
                event: withPools([
                    { groupSlug: "dataingenir", classYear: null },
                ]),
            }),
        ).toBe(true);
    });

    it("still matches a cohort pool after a change of programme", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["2023", "dataingenir"]),
                userClassYear: 4,
                supersededStudySlugs: new Set(["dataingenir"]),
                event: withPools([{ groupSlug: "2023", classYear: null }]),
            }),
        ).toBe(true);
    });

    it("keeps every other pool on the same event reachable", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["dataingenir", "webba"]),
                userClassYear: null,
                supersededStudySlugs: new Set(["dataingenir"]),
                event: withPools([
                    { groupSlug: "dataingenir", classYear: null },
                    { groupSlug: "webba", classYear: null },
                ]),
            }),
        ).toBe(true);
    });

    it("leaves a class-only pool untouched by a change of programme", () => {
        expect(
            isUserPrioritized({
                ...base,
                userGroupSlugs: new Set(["dataingenir"]),
                userClassYear: 4,
                supersededStudySlugs: new Set(["dataingenir"]),
                event: withPools([{ groupSlug: null, classYear: 4 }]),
            }),
        ).toBe(true);
    });

    it("keeps striking out members with three or more strikes", () => {
        expect(
            isUserPrioritized({
                userGroupSlugs: new Set(["webba"]),
                userClassYear: null,
                event: withPools([{ groupSlug: "webba", classYear: null }]),
                strikeCount: 3,
                enforcesPreviousStrikes: true,
                isNamedIndividually: false,
            }),
        ).toBe(false);
    });
});
