import { parseEnv } from "@leonardo/core/env";
import { describe, expect, it } from "vitest";

describe("EMAIL_API_KEY", () => {
    it("has no fallback, so the email API stays closed until a key is set", () => {
        expect(parseEnv({}).EMAIL_API_KEY).toBeUndefined();
    });
});
