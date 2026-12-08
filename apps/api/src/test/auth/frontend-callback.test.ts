import { withFrontendCallback } from "@leonardo/auth";
import { describe, expect, it } from "vitest";

const FRONTEND = "https://industrielldesign.no";

describe("withFrontendCallback", () => {
    it("rewrites the default relative callbackURL to the frontend", () => {
        const url =
            "https://api.industrielldesign.no/api/auth/verify-email?token=abc&callbackURL=%2F";
        const result = new URL(withFrontendCallback(url, FRONTEND));
        expect(result.searchParams.get("callbackURL")).toBe(
            "https://industrielldesign.no/",
        );
        expect(result.origin).toBe("https://api.industrielldesign.no");
        expect(result.searchParams.get("token")).toBe("abc");
    });

    it("rewrites relative paths against the frontend, keeping the path", () => {
        const url =
            "https://api.industrielldesign.no/api/auth/verify-email?token=abc&callbackURL=%2Fprofil";
        const result = new URL(withFrontendCallback(url, FRONTEND));
        expect(result.searchParams.get("callbackURL")).toBe(
            "https://industrielldesign.no/profil",
        );
    });

    it("adds a frontend callbackURL when none is present", () => {
        const url =
            "https://api.industrielldesign.no/api/auth/verify-email?token=abc";
        const result = new URL(withFrontendCallback(url, FRONTEND));
        expect(result.searchParams.get("callbackURL")).toBe(
            "https://industrielldesign.no/",
        );
    });

    it("leaves absolute callback URLs untouched", () => {
        const url =
            "https://api.industrielldesign.no/api/auth/reset-password/tok123?callbackURL=https%3A%2F%2Findustrielldesign.no%2Freset-password";
        const result = new URL(withFrontendCallback(url, FRONTEND));
        expect(result.searchParams.get("callbackURL")).toBe(
            "https://industrielldesign.no/reset-password",
        );
        expect(result.pathname).toBe("/api/auth/reset-password/tok123");
    });

    it("returns invalid URLs unchanged", () => {
        expect(withFrontendCallback("not-a-url", FRONTEND)).toBe("not-a-url");
    });
});
