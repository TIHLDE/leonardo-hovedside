import { describe, expect, it } from "vitest";
import { jobClassRange, jobDeadline, jobTypeLabel } from "./job";

describe("jobClassRange", () => {
    it("sier «Alle» når hele løpet og alumni er med", () => {
        expect(jobClassRange("first", "alumni")).toBe("Alle");
    });

    it("viser ett trinn alene", () => {
        expect(jobClassRange("fourth", "fourth")).toBe("4. klasse");
        expect(jobClassRange("alumni", "alumni")).toBe("Alumni");
    });

    it("viser et spenn med tankestrek", () => {
        expect(jobClassRange("third", "fifth")).toBe("3.–5. klasse");
    });

    it("tar med alumni i slutten av et spenn", () => {
        expect(jobClassRange("fourth", "alumni")).toBe("4. klasse og alumni");
    });
});

describe("jobDeadline", () => {
    it("sier fortløpende når bedriften ansetter løpende", () => {
        expect(
            jobDeadline({
                deadline: "2027-01-15T22:59:00Z",
                isContinuouslyHiring: true,
            }),
        ).toBe("Fortløpende");
    });

    it("viser datoen i Oslo-tid", () => {
        expect(
            jobDeadline({
                deadline: "2027-01-15T23:30:00Z",
                isContinuouslyHiring: false,
            }),
        ).toBe("lørdag 16. januar");
    });
});

describe("jobTypeLabel", () => {
    it("oversetter stillingstypen", () => {
        expect(jobTypeLabel("summer_job")).toBe("Sommerjobb");
    });
});
