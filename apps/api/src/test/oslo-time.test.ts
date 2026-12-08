import {
    currentAcademicYear,
    osloDateParts,
} from "@leonardo/auth/academic-year";
import { describe, expect, test } from "vitest";
import {
    formatOsloDate,
    formatOsloDateTime,
    isoDateInOslo,
    startOfTodayInOslo,
} from "~/lib/oslo-day";

describe("Norwegian calendar day", () => {
    test("the two hours after Oslo midnight belong to the new day", () => {
        const justAfterMidnight = new Date("2026-08-26T22:30:00Z");
        expect(isoDateInOslo(justAfterMidnight)).toBe("2026-08-27");
        expect(justAfterMidnight.toISOString().slice(0, 10)).toBe("2026-08-26");
    });

    test("the last minute before Oslo midnight still belongs to the old day", () => {
        expect(isoDateInOslo(new Date("2026-08-26T21:59:59Z"))).toBe(
            "2026-08-26",
        );
    });

    test("start of today is Oslo midnight, in both summer and winter time", () => {
        expect(
            startOfTodayInOslo(new Date("2026-08-26T22:30:00Z")).toISOString(),
        ).toBe("2026-08-26T22:00:00.000Z");
        expect(
            startOfTodayInOslo(new Date("2026-01-15T23:30:00Z")).toISOString(),
        ).toBe("2026-01-15T23:00:00.000Z");
    });

    test("an instant is never before the start of its own Norwegian day", () => {
        for (const iso of [
            "2026-08-26T22:00:00Z",
            "2026-08-26T22:30:00Z",
            "2026-03-29T00:30:00Z",
            "2026-10-25T00:30:00Z",
            "2026-12-31T23:30:00Z",
        ]) {
            const instant = new Date(iso);
            expect(startOfTodayInOslo(instant).getTime()).toBeLessThanOrEqual(
                instant.getTime(),
            );
        }
    });
});

describe("academic year", () => {
    test("rolls over at Oslo midnight on 1 August, not at UTC midnight", () => {
        expect(currentAcademicYear(new Date("2026-07-31T22:30:00Z"))).toBe(
            2026,
        );
        expect(currentAcademicYear(new Date("2026-07-31T21:30:00Z"))).toBe(
            2025,
        );
    });

    test("the Feide registration windows read the Norwegian day", () => {
        expect(osloDateParts(new Date("2026-08-15T21:30:00Z"))).toEqual([
            2026, 7, 15,
        ]);
        expect(osloDateParts(new Date("2026-08-15T22:30:00Z"))).toEqual([
            2026, 7, 16,
        ]);
    });

    test("a spring instant belongs to the intake that started last August", () => {
        expect(currentAcademicYear(new Date("2027-03-15T12:00:00Z"))).toBe(
            2026,
        );
    });
});

describe("rendering", () => {
    test("renders Norwegian wall-clock time, not the container's", () => {
        const signedAt = new Date("2026-08-26T22:30:00Z");
        expect(
            formatOsloDateTime(signedAt, {
                dateStyle: "medium",
                timeStyle: "short",
            }),
        ).toBe("27. aug. 2026, 00:30");
        expect(
            formatOsloDate(signedAt, {
                day: "numeric",
                month: "long",
                year: "numeric",
            }),
        ).toBe("27. august 2026");
    });
});
