import { STRIKE_ACTIVE_DAYS, getStrikeActiveCutoff } from "~/lib/event/strikes";
import { assert, describe, expect, test } from "vitest";

const DAY_MS = 24 * 60 * 60 * 1000;

function isActive(createdAt: Date, now: Date): boolean {
    return createdAt.getTime() >= getStrikeActiveCutoff(now).getTime();
}

describe("strike expiry cutoff", () => {
    test("strike is active within the 20-day window (no freeze)", () => {
        const now = new Date(Date.UTC(2025, 9, 20));
        const justCreated = new Date(now.getTime() - 1 * DAY_MS);
        const day19 = new Date(now.getTime() - 19 * DAY_MS);
        assert.isTrue(isActive(justCreated, now));
        assert.isTrue(isActive(day19, now));
    });

    test("strike expires after 20 days (no freeze)", () => {
        const now = new Date(Date.UTC(2025, 9, 20));
        const day21 = new Date(now.getTime() - 21 * DAY_MS);
        assert.isFalse(isActive(day21, now));
    });

    test("cutoff equals now minus 20 days when no freeze is in the window", () => {
        const now = new Date(Date.UTC(2025, 9, 20));
        expect(getStrikeActiveCutoff(now).getTime()).toBe(
            now.getTime() - STRIKE_ACTIVE_DAYS * DAY_MS,
        );
    });

    test("winter freeze holds a strike active through the period", () => {
        const createdAt = new Date(Date.UTC(2025, 10, 25));

        const duringFreeze = new Date(Date.UTC(2025, 11, 28));
        assert.isTrue(isActive(createdAt, duringFreeze));

        const justAfterFreeze = new Date(Date.UTC(2026, 0, 12));
        assert.isTrue(isActive(createdAt, justAfterFreeze));

        const wellAfterFreeze = new Date(Date.UTC(2026, 1, 15));
        assert.isFalse(isActive(createdAt, wellAfterFreeze));
    });

    test("summer freeze holds a strike active through the period", () => {
        const createdAt = new Date(Date.UTC(2025, 4, 1));
        const duringFreeze = new Date(Date.UTC(2025, 6, 1));
        assert.isTrue(isActive(createdAt, duringFreeze));
        const justAfterFreeze = new Date(Date.UTC(2025, 7, 22));
        assert.isTrue(isActive(createdAt, justAfterFreeze));
    });

    test("strike expiring before a freeze begins is not revived by it", () => {
        const createdAt = new Date(Date.UTC(2025, 10, 1));
        const duringFreeze = new Date(Date.UTC(2025, 11, 28));
        assert.isFalse(isActive(createdAt, duringFreeze));
    });
});
