import { describe, expect, it } from "vitest";
import { ApiError } from "./api";
import { lateCancellation, registerProblem } from "./event-registration";

const deadline = "2026-12-10T12:00:00.000Z";
const after = new Date("2026-12-11T00:00:00.000Z");
const before = new Date("2026-12-09T00:00:00.000Z");
const strikeEvent = {
    cancellationDeadline: deadline,
    canCauseStrikes: true,
    isPaidEvent: false,
};

describe("lateCancellation", () => {
    it("warns only for a confirmed spot after the deadline", () => {
        expect(
            lateCancellation(strikeEvent, { status: "registered" }, after),
        ).toBe(true);
        expect(
            lateCancellation(strikeEvent, { status: "registered" }, before),
        ).toBe(false);
        expect(
            lateCancellation(strikeEvent, { status: "waitlisted" }, after),
        ).toBe(false);
    });

    it("never warns when the event gives no strikes", () => {
        expect(
            lateCancellation(
                { ...strikeEvent, isPaidEvent: true },
                { status: "registered" },
                after,
            ),
        ).toBe(false);
        expect(
            lateCancellation(
                { ...strikeEvent, canCauseStrikes: false },
                { status: "registered" },
                after,
            ),
        ).toBe(false);
        expect(
            lateCancellation(
                { ...strikeEvent, cancellationDeadline: null },
                { status: "registered" },
                after,
            ),
        ).toBe(false);
    });
});

describe("registerProblem", () => {
    it("asks for the event rules when they are missing", () => {
        expect(
            registerProblem(
                new ApiError(
                    403,
                    "",
                    "You must accept the event rules before registering for events",
                ),
            ),
        ).toEqual({ kind: "rules" });
    });

    it("passes Norwegian messages from the API through", () => {
        const text =
            "Du må svare på evalueringen for Bedpres før du kan melde deg på flere arrangementer";
        expect(registerProblem(new ApiError(403, "", text))).toEqual({
            kind: "message",
            text,
        });
    });

    it("translates English messages", () => {
        expect(
            registerProblem(
                new ApiError(
                    409,
                    "",
                    "User is already registered for this event",
                ),
            ),
        ).toEqual({ kind: "message", text: "Du er allerede påmeldt." });
        expect(registerProblem(new Error("nett"))).toEqual({
            kind: "message",
            text: "Fikk ikke kontakt. Prøv igjen om litt.",
        });
    });
});
