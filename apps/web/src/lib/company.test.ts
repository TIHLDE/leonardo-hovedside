import { describe, expect, it } from "vitest";
import { splitList, upcomingSemesters } from "./company";

describe("upcomingSemesters", () => {
    it("starter med våren når det er vår", () => {
        expect(upcomingSemesters(new Date(2027, 2, 1))).toEqual([
            "Vår 2027",
            "Høst 2027",
            "Vår 2028",
            "Høst 2028",
        ]);
    });

    it("starter med høsten fra juni", () => {
        expect(upcomingSemesters(new Date(2026, 5, 1), 2)).toEqual([
            "Høst 2026",
            "Vår 2027",
        ]);
    });

    it("hopper til neste vår i desember, når høsten nesten er over", () => {
        expect(upcomingSemesters(new Date(2026, 11, 8), 3)).toEqual([
            "Vår 2027",
            "Høst 2027",
            "Vår 2028",
        ]);
    });
});

describe("splitList", () => {
    it("deler på komma og linjeskift og fjerner tomme", () => {
        expect(splitList("Bærekraft, sirkulær design\n\nUX ,")).toEqual([
            "Bærekraft",
            "sirkulær design",
            "UX",
        ]);
    });
});
