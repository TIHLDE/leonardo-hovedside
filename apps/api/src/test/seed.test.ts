import { describe, expect } from "vitest";
import { PERMISSIONS_SET } from "@leonardo/auth/rbac";
import seed from "~/db/seed";
import { integrationTest } from "~/test/config/integration";

describe("seed", () => {
    integrationTest(
        "creates Leonardo's board, committees and sub-groups, and can run again",
        async ({ ctx }) => {
            await seed(ctx);
            await seed(ctx);

            const groups = await ctx.db.query.group.findMany({
                columns: { slug: true, type: true, contactEmail: true },
            });
            const bySlug = new Map(groups.map((g) => [g.slug, g]));

            expect(bySlug.get("styret")).toMatchObject({
                type: "BOARD",
                contactEmail: "ilpresidente@industrielldesign.no",
            });
            for (const slug of [
                "arrkom",
                "bedkom",
                "fadderkom",
                "festkom",
                "ipdkom",
                "medda",
                "redda",
                "webba",
            ]) {
                expect(bySlug.get(slug)?.type).toBe("COMMITTEE");
            }
            expect(
                groups.filter((g) => g.type === "INTERESTGROUP"),
            ).toHaveLength(8);
            expect(bySlug.has("hs")).toBe(false);
            expect(bySlug.has("index")).toBe(false);

            const positions = await ctx.db.query.groupPosition.findMany({
                where: { groupSlug: "styret" },
                columns: { name: true, permissions: true },
            });
            expect(positions).toHaveLength(9);
            for (const position of positions) {
                for (const permission of position.permissions ?? []) {
                    expect(PERMISSIONS_SET.has(permission)).toBe(true);
                }
            }
            expect(
                positions.find((p) => p.name === "Websjef")?.permissions,
            ).toEqual(["root"]);

            const webba = await ctx.db.query.group.findFirst({
                where: { slug: "webba" },
                columns: { memberGlobalPermissions: true },
            });
            expect(webba?.memberGlobalPermissions).not.toContain("root");
            expect(webba?.memberGlobalPermissions?.length).toBeGreaterThan(0);
        },
        500_000,
    );
});
