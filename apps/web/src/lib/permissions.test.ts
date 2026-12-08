import { describe, expect, it } from "vitest";
import { hasAnyPermission } from "./permissions";

describe("hasAnyPermission", () => {
    it("is true when one of the wanted permissions is granted", () => {
        expect(
            hasAnyPermission(
                ["events:view", "overheard:manage"],
                ["overheard:view", "overheard:manage"],
            ),
        ).toBe(true);
    });

    it("is false when none are granted", () => {
        expect(hasAnyPermission([], ["overheard:view"])).toBe(false);
        expect(hasAnyPermission(["overheard:delete"], ["overheard:view"])).toBe(
            false,
        );
    });
});
