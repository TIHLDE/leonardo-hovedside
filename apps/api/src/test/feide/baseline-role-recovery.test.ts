import {
    feideTokenReader,
    recoverMissingBaselineRole,
} from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { and, eq, inArray } from "drizzle-orm";
import { afterEach, describe, expect, vi } from "vitest";
import { integrationTest } from "~/test/config/integration";
import type { IntegrationTestContext } from "~/test/config/integration";

const dataportenGroups = [
    {
        id: "fc:fs:fs:kull:ntnu.no:BIDATA:2026H",
        type: "fc:fs:kull",
        displayName: "Kull for Høst 2026 BIDATA",
        membership: { active: true },
    },
];

const stubDataporten = () => {
    const fetchMock = vi.fn(async (input: string | URL | Request) => {
        const url = String(input instanceof Request ? input.url : input);
        if (url.includes("groups-api.dataporten.no")) {
            return new Response(JSON.stringify(dataportenGroups), {
                status: 200,
            });
        }
        if (url.includes("auth.dataporten.no/openid/userinfo")) {
            return new Response(
                JSON.stringify({
                    sub: "feide-sub",
                    "dataporten-userid_sec": ["feide:testuser@ntnu.no"],
                }),
                { status: 200 },
            );
        }
        throw new Error(`Unexpected fetch in test: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
};

async function seedStudyProgramme(ctx: IntegrationTestContext) {
    await ctx.db.insert(schema.group).values({
        slug: "dataingenior",
        name: "Dataingeniør",
        type: "STUDY",
        finesInfo: "",
        finesActivated: false,
    });
    await ctx.db.insert(schema.studyProgram).values({
        slug: "dataingenior",
        feideCode: "BIDATA",
        displayName: "Dataingeniør",
        type: "bachelor",
    });
    await ctx.db
        .insert(schema.role)
        .values([{ name: "member" }, { name: "alumni" }])
        .onConflictDoNothing();
}

async function linkFeideAccount(
    ctx: IntegrationTestContext,
    userId: string,
    accountId: string,
) {
    await ctx.db.insert(schema.account).values({
        id: `acc-${accountId}`,
        userId,
        providerId: "feide",
        accountId,
        accessToken: "token-from-the-login",
        createdAt: new Date(),
        updatedAt: new Date(),
    });
}

async function baselineRolesOf(ctx: IntegrationTestContext, userId: string) {
    const rows = await ctx.db
        .select({ name: schema.role.name })
        .from(schema.userRole)
        .innerJoin(schema.role, eq(schema.role.id, schema.userRole.roleId))
        .where(
            and(
                eq(schema.userRole.userId, userId),
                inArray(schema.role.name, ["member", "alumni"]),
            ),
        );
    return rows.map((r) => r.name);
}

afterEach(() => {
    vi.unstubAllGlobals();
});

describe("recoverMissingBaselineRole", () => {
    integrationTest(
        "gives back the member role a failed callback sync never assigned",
        async ({ ctx }) => {
            stubDataporten();
            await seedStudyProgramme(ctx);

            const user = await ctx.utils.createTestUser();
            await linkFeideAccount(ctx, user.id, "feide-recovery-1");

            expect(await baselineRolesOf(ctx, user.id)).toEqual([]);

            await recoverMissingBaselineRole(
                ctx.db,
                user.id,
                feideTokenReader(await ctx.auth.$context),
            );

            expect(await baselineRolesOf(ctx, user.id)).toEqual(["member"]);
        },
        500_000,
    );

    integrationTest(
        "costs nothing for the members who already have a role",
        async ({ ctx }) => {
            const fetchMock = stubDataporten();
            await seedStudyProgramme(ctx);

            const user = await ctx.utils.createTestUser();
            await linkFeideAccount(ctx, user.id, "feide-recovery-2");

            const [memberRole] = await ctx.db
                .select({ id: schema.role.id })
                .from(schema.role)
                .where(eq(schema.role.name, "member"));
            await ctx.db
                .insert(schema.userRole)
                .values({ userId: user.id, roleId: memberRole?.id ?? 0 });

            await recoverMissingBaselineRole(
                ctx.db,
                user.id,
                feideTokenReader(await ctx.auth.$context),
            );

            expect(fetchMock).not.toHaveBeenCalled();
            expect(await baselineRolesOf(ctx, user.id)).toEqual(["member"]);
        },
        500_000,
    );

    integrationTest(
        "leaves a self-registered account without a Feide login alone",
        async ({ ctx }) => {
            const fetchMock = stubDataporten();
            await seedStudyProgramme(ctx);

            const user = await ctx.utils.createTestUser();

            await recoverMissingBaselineRole(
                ctx.db,
                user.id,
                feideTokenReader(await ctx.auth.$context),
            );

            expect(fetchMock).not.toHaveBeenCalled();
            expect(await baselineRolesOf(ctx, user.id)).toEqual([]);
        },
        500_000,
    );

    integrationTest(
        "queues an account Feide cannot place for admin approval",
        async ({ ctx }) => {
            vi.stubGlobal(
                "fetch",
                vi.fn(async (input: string | URL | Request) => {
                    const url = String(
                        input instanceof Request ? input.url : input,
                    );
                    if (url.includes("groups-api.dataporten.no")) {
                        return new Response("[]", { status: 200 });
                    }
                    if (url.includes("auth.dataporten.no/openid/userinfo")) {
                        return new Response(
                            JSON.stringify({
                                sub: "feide-sub",
                                "dataporten-userid_sec": [
                                    "feide:stranger@ntnu.no",
                                ],
                            }),
                            { status: 200 },
                        );
                    }
                    throw new Error(`Unexpected fetch in test: ${url}`);
                }),
            );
            await seedStudyProgramme(ctx);

            const user = await ctx.utils.createTestUser();
            await linkFeideAccount(ctx, user.id, "feide-unplaceable");

            await recoverMissingBaselineRole(
                ctx.db,
                user.id,
                feideTokenReader(await ctx.auth.$context),
            );

            expect(await baselineRolesOf(ctx, user.id)).toEqual([]);

            const [row] = await ctx.db
                .select({ status: schema.user.approvalStatus })
                .from(schema.user)
                .where(eq(schema.user.id, user.id));

            expect(row?.status).toBe("pending");
        },
        500_000,
    );

    integrationTest(
        "clears the queue entry once Feide places the member",
        async ({ ctx }) => {
            stubDataporten();
            await seedStudyProgramme(ctx);

            const user = await ctx.utils.createTestUser();
            await linkFeideAccount(ctx, user.id, "feide-placed-later");

            await ctx.db
                .update(schema.user)
                .set({ approvalStatus: "pending" })
                .where(eq(schema.user.id, user.id));

            await recoverMissingBaselineRole(
                ctx.db,
                user.id,
                feideTokenReader(await ctx.auth.$context),
            );

            expect(await baselineRolesOf(ctx, user.id)).toEqual(["member"]);

            const [row] = await ctx.db
                .select({ status: schema.user.approvalStatus })
                .from(schema.user)
                .where(eq(schema.user.id, user.id));

            expect(row?.status).toBe("approved");
        },
        500_000,
    );
});
