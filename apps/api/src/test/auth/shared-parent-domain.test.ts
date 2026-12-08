import { describe, expect, it } from "vitest";

import { sharedParentDomain } from "@leonardo/auth";

describe("sharedParentDomain", () => {
    it("finds the parent when the API is a subdomain of the frontend", () => {
        expect(
            sharedParentDomain(
                "https://industrielldesign.no",
                "https://api.industrielldesign.no",
            ),
        ).toBe("industrielldesign.no");
    });

    it("finds the parent when both are sibling subdomains", () => {
        expect(
            sharedParentDomain(
                "https://www.industrielldesign.no",
                "https://api.industrielldesign.no",
            ),
        ).toBe("industrielldesign.no");
    });

    it("returns undefined for identical hosts (localhost dev)", () => {
        expect(
            sharedParentDomain(
                "http://localhost:3000",
                "http://localhost:4000",
            ),
        ).toBeUndefined();
    });

    it("returns undefined for unrelated hosts", () => {
        expect(
            sharedParentDomain(
                "https://leonardo-preview.vercel.app",
                "https://api.industrielldesign.no",
            ),
        ).toBeUndefined();
    });

    it("never widens the cookie to a bare TLD", () => {
        expect(
            sharedParentDomain(
                "https://industrielldesign.no",
                "https://ntnu.org",
            ),
        ).toBeUndefined();
    });
});
