import { programmeLength } from "@leonardo/auth/academic-year";
import { parseValidStudyPrograms } from "@leonardo/auth/feide";
import {
    LEONARDO_PROGRAMMES,
    replaceStudyProgrammesForTests,
    studyProgrammes,
} from "@leonardo/auth/study-programmes";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const kull = (code: string, term: string) => ({
    id: `fc:fs:fs:kull:ntnu.no:${code}:${term}`,
    type: "fc:fs:kull",
    displayName: code,
    membership: { active: true },
});

describe("Leonardo's study programmes", () => {
    let previous: ReturnType<typeof studyProgrammes>;

    beforeEach(() => {
        previous = studyProgrammes();
        replaceStudyProgrammesForTests(LEONARDO_PROGRAMMES);
    });

    afterEach(() => {
        replaceStudyProgrammesForTests(previous);
    });

    it("accepts MTDESIG and ignores other programmes", () => {
        const programs = parseValidStudyPrograms([
            kull("MTDESIG", "2024H"),
            kull("BIDATA", "2024H"),
        ] as Parameters<typeof parseValidStudyPrograms>[0]);

        expect(programs).toEqual([
            { code: "MTDESIG", startYear: 2024, active: true },
        ]);
    });

    it("runs industrial design for five years", () => {
        expect(programmeLength("industriell-design")).toBe(5);
    });
});
