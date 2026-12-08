import {
    FEIDE_CHECK_MAX_AGE_DAYS,
    isFeideCheckCurrent,
} from "@leonardo/auth/feide";
import { describe, expect, it } from "vitest";
import { deriveStudyFromGroups } from "~/lib/user/study";

const NOW = new Date("2026-09-03T12:00:00Z");

const daysBefore = (days: number) =>
    new Date(NOW.getTime() - days * 24 * 60 * 60 * 1000);

const study = (
    slug: string,
    over: {
        feideActive?: boolean | null;
        feideCheckedAt?: Date | null;
        startYear?: number | null;
    } = {},
) => ({
    slug,
    name: slug,
    type: "STUDY",
    isStudyProgramme: true,
    ...over,
});

describe("isFeideCheckCurrent", () => {
    it("holds for 120 days and no longer", () => {
        expect(
            isFeideCheckCurrent(daysBefore(FEIDE_CHECK_MAX_AGE_DAYS - 1), NOW),
        ).toBe(true);
        expect(
            isFeideCheckCurrent(daysBefore(FEIDE_CHECK_MAX_AGE_DAYS + 1), NOW),
        ).toBe(false);
    });

    it("treats a missing answer as not current", () => {
        expect(isFeideCheckCurrent(null, NOW)).toBe(false);
        expect(isFeideCheckCurrent(undefined, NOW)).toBe(false);
    });

    it("survives a semester without expiring", () => {
        const startOfTerm = new Date("2026-09-01T10:00:00Z");
        const december = new Date("2026-12-20T10:00:00Z");
        expect(isFeideCheckCurrent(startOfTerm, december)).toBe(true);
    });
});

describe("deriveStudyFromGroups — verification", () => {
    it("calls a recently confirmed enrolment active", () => {
        expect(
            deriveStudyFromGroups(
                [
                    study("dataingenir", {
                        feideActive: true,
                        feideCheckedAt: daysBefore(3),
                        startYear: 2025,
                    }),
                ],
                NOW,
            ).verification,
        ).toBe("active");
    });

    it("calls an old answer stale", () => {
        expect(
            deriveStudyFromGroups(
                [
                    study("dataingenir", {
                        feideActive: true,
                        feideCheckedAt: daysBefore(200),
                        startYear: 2025,
                    }),
                ],
                NOW,
            ).verification,
        ).toBe("stale");
    });

    it("calls a study Feide never spoke for unverified", () => {
        expect(
            deriveStudyFromGroups([study("dataingenir")], NOW).verification,
        ).toBe("unverified");
        expect(deriveStudyFromGroups([], NOW).verification).toBe("unverified");
    });

    it("reads the verification off the programme it actually shows", () => {
        const result = deriveStudyFromGroups(
            [
                study("dataingenir", {
                    feideActive: false,
                    feideCheckedAt: daysBefore(300),
                    startYear: 2022,
                }),
                study("digital-samhandling", {
                    feideActive: true,
                    feideCheckedAt: daysBefore(2),
                    startYear: 2026,
                }),
            ],
            NOW,
        );

        expect(result.studyProgram).toBe("digital-samhandling");
        expect(result.verification).toBe("active");
    });

    it("has nothing to say about a member with no programme at all", () => {
        const onlyCohort = deriveStudyFromGroups(
            [{ slug: "2025", name: "2025", type: "STUDYYEAR" }],
            NOW,
        );

        expect(onlyCohort.studyProgram).toBeNull();
        expect(onlyCohort.verification).toBe("unverified");
    });

    it("keeps a confirmed departure apart from a confirmed enrolment", () => {
        expect(
            deriveStudyFromGroups(
                [
                    study("dataingenir", {
                        feideActive: false,
                        feideCheckedAt: daysBefore(5),
                        startYear: 2022,
                    }),
                ],
                NOW,
            ).verification,
        ).toBe("inactive");
    });

    it("calls an old 'not enrolled' stale, not inactive", () => {
        expect(
            deriveStudyFromGroups(
                [
                    study("dataingenir", {
                        feideActive: false,
                        feideCheckedAt: daysBefore(200),
                        startYear: 2022,
                    }),
                ],
                NOW,
            ).verification,
        ).toBe("stale");
    });
});
