import { describe, expect, it } from "vitest";
import { formatDateTime, formatEventTime, formatShortDate } from "./date";

describe("datoformat", () => {
    it("viser kort dato i norsk tid", () => {
        expect(formatShortDate("2026-12-10T23:30:00Z")).toBe("11. des.");
    });

    it("viser dag, dato og klokkeslett", () => {
        expect(formatDateTime("2026-12-10T17:00:00Z")).toBe(
            "torsdag 10. desember kl. 18:00",
        );
    });

    it("slår sammen start og slutt samme dag", () => {
        expect(
            formatEventTime("2026-12-10T17:00:00Z", "2026-12-10T20:30:00Z"),
        ).toBe("torsdag 10. desember kl. 18:00–21:30");
    });

    it("viser begge datoene når arrangementet går over midnatt", () => {
        expect(
            formatEventTime("2026-12-10T20:00:00Z", "2026-12-11T01:00:00Z"),
        ).toBe(
            "torsdag 10. desember kl. 21:00 – fredag 11. desember kl. 02:00",
        );
    });
});
