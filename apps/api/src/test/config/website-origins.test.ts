import { describe, expect, it } from "vitest";

import { parseEnv } from "@leonardo/core/env";

describe("WEBSITE_ORIGINS", () => {
    it("accepts both sides of the industrielldesign.no cutover in production", () => {
        const env = parseEnv({
            NODE_ENV: "production",
            WEBSITE_URL: "https://ny.industrielldesign.no",
        });

        expect(env.WEBSITE_ORIGINS).toContain(
            "https://ny.industrielldesign.no",
        );
        expect(env.WEBSITE_ORIGINS).toContain("https://industrielldesign.no");
        expect(env.WEBSITE_ORIGINS).toContain(
            "https://www.industrielldesign.no",
        );
    });

    it("still accepts the cutover set once WEBSITE_URL has moved over", () => {
        const env = parseEnv({
            NODE_ENV: "production",
            WEBSITE_URL: "https://industrielldesign.no",
        });

        expect(env.WEBSITE_ORIGINS).toContain("https://industrielldesign.no");
        expect(env.WEBSITE_ORIGINS).toContain(
            "https://ny.industrielldesign.no",
        );
    });

    it("lists WEBSITE_URL first, since links are built from it", () => {
        const env = parseEnv({
            NODE_ENV: "production",
            WEBSITE_URL: "https://ny.industrielldesign.no",
        });

        expect(env.WEBSITE_ORIGINS[0]).toBe("https://ny.industrielldesign.no");
    });

    it("drops a trailing slash so it can match an Origin header", () => {
        const env = parseEnv({
            NODE_ENV: "production",
            WEBSITE_URL: "https://industrielldesign.no/",
        });

        expect(env.WEBSITE_ORIGINS).toContain("https://industrielldesign.no");
        expect(env.WEBSITE_ORIGINS).not.toContain(
            "https://industrielldesign.no/",
        );
    });

    it("does not widen dev beyond WEBSITE_URL", () => {
        const env = parseEnv({
            NODE_ENV: "development",
            WEBSITE_URL: "http://localhost:3000",
        });

        expect(env.WEBSITE_ORIGINS).toEqual(["http://localhost:3000"]);
    });

    it("lets an explicit list override the production default", () => {
        const env = parseEnv({
            NODE_ENV: "production",
            WEBSITE_URL: "https://industrielldesign.no",
            EXTRA_WEBSITE_ORIGINS:
                "https://beta.industrielldesign.no, https://industrielldesign.no",
        });

        expect(env.WEBSITE_ORIGINS).toEqual([
            "https://industrielldesign.no",
            "https://beta.industrielldesign.no",
        ]);
    });
});
