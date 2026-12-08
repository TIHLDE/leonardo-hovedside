import { describe, expect, it } from "vitest";
import { initials, safeNext } from "./auth";

describe("safeNext", () => {
    it("keeps paths on this site", () => {
        expect(safeNext("/profil")).toBe("/profil");
        expect(safeNext("/arrangementer/arr-1?x=1")).toBe(
            "/arrangementer/arr-1?x=1",
        );
    });

    it("falls back to the front page for anything else", () => {
        expect(safeNext(undefined)).toBe("/");
        expect(safeNext("https://example.com")).toBe("/");
        expect(safeNext("//example.com")).toBe("/");
        expect(safeNext("profil")).toBe("/");
        expect(safeNext("/\\evil.example")).toBe("/");
        expect(safeNext("/\t/evil.example")).toBe("/");
        expect(safeNext("/%5Cevil.example")).toBe("/%5Cevil.example");
    });
});

describe("initials", () => {
    it("uses the first and last name", () => {
        expect(initials("Ola Nordmann")).toBe("ON");
        expect(initials("kari  mellom nordmann")).toBe("KN");
        expect(initials("Ola")).toBe("O");
        expect(initials("  ")).toBe("?");
    });
});
