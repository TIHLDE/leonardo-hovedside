import { describe, expect, it } from "vitest";
import { pickLandingEvents } from "./landing-events";

describe("pickLandingEvents", () => {
    it("shows the furthest upcoming event first, then the two latest past ones", () => {
        expect(
            pickLandingEvents(["mon", "tue", "wed"], ["sun", "sat", "fri"]),
        ).toEqual(["wed", "tue", "mon", "sun", "sat"]);
    });

    it("keeps only the five soonest upcoming events when there are more", () => {
        expect(pickLandingEvents([1, 2, 3, 4, 5, 6, 7], [0])).toEqual([
            5, 4, 3, 2, 1,
        ]);
    });

    it("fills with past events when nothing is upcoming", () => {
        expect(pickLandingEvents([], ["a", "b", "c", "d", "e", "f"])).toEqual([
            "a",
            "b",
            "c",
            "d",
            "e",
        ]);
    });

    it("returns what exists when there are fewer than five events", () => {
        expect(pickLandingEvents(["x"], [])).toEqual(["x"]);
    });
});
