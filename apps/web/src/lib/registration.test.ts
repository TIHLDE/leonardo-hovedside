import { describe, expect, it } from "vitest";
import { type RegistrationInput, registrationState } from "./registration";

const NOW = new Date("2026-12-08T12:00:00Z");

const base: RegistrationInput = {
    requiresSigningUp: true,
    closed: false,
    registrationStart: "2026-12-01T12:00:00Z",
    registrationEnd: "2026-12-09T12:00:00Z",
    endTime: "2026-12-10T20:00:00Z",
    capacity: 40,
    registeredCount: 10,
    allowWaitlist: true,
};

describe("registrationState", () => {
    it("er åpen innenfor vinduet", () => {
        expect(registrationState(base, NOW)).toEqual({
            kind: "open",
            closesAt: base.registrationEnd,
            full: false,
            waitlist: false,
        });
    });

    it("er ferdig når arrangementet er over, uansett påmelding", () => {
        expect(
            registrationState(
                { ...base, endTime: "2026-12-08T11:00:00Z" },
                NOW,
            ),
        ).toEqual({ kind: "ended" });
    });

    it("trenger ingen påmelding", () => {
        expect(
            registrationState({ ...base, requiresSigningUp: false }, NOW),
        ).toEqual({ kind: "not-required" });
    });

    it("er stengt når arrangøren har stengt den", () => {
        expect(registrationState({ ...base, closed: true }, NOW)).toEqual({
            kind: "closed",
        });
    });

    it("har ikke åpnet ennå", () => {
        expect(
            registrationState(
                { ...base, registrationStart: "2026-12-08T13:00:00Z" },
                NOW,
            ),
        ).toEqual({ kind: "not-open", opensAt: "2026-12-08T13:00:00Z" });
    });

    it("er stengt etter fristen", () => {
        expect(
            registrationState(
                { ...base, registrationEnd: "2026-12-08T12:00:00Z" },
                NOW,
            ),
        ).toEqual({ kind: "closed" });
    });

    it("er full med venteliste", () => {
        expect(
            registrationState({ ...base, registeredCount: 40 }, NOW),
        ).toMatchObject({ kind: "open", full: true, waitlist: true });
    });

    it("er full uten venteliste", () => {
        expect(
            registrationState(
                { ...base, registeredCount: 40, allowWaitlist: false },
                NOW,
            ),
        ).toMatchObject({ kind: "open", full: true, waitlist: false });
    });

    it("har ingen grense uten kapasitet", () => {
        expect(
            registrationState(
                { ...base, capacity: null, registeredCount: 500 },
                NOW,
            ),
        ).toMatchObject({ kind: "open", full: false });
    });
});
