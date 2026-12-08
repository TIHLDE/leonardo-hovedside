import { schema } from "@leonardo/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { assertCanActOnUser } from "~/lib/user/rank";
import { route } from "~/lib/route";
import { listMemberStudyPrograms } from "~/lib/user/study";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    updateStudyYearInputSchema,
    updateStudyYearResponseSchema,
} from "../schema";

export const updateStudyYearRoute = route().patch(
    "/:id/study-year",
    describeRoute({
        tags: ["users"],
        summary: "Correct a member's cohort",
        operationId: "updateUserStudyYear",
        description:
            "Set a member's cohort start year by hand, overriding what Feide reports. Moves their STUDYYEAR group to match. Requires 'users:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateStudyYearResponseSchema,
            description: "Cohort updated",
        })
        .notFound({ description: "User not found" })
        .forbidden({ description: "Requires users:manage" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:manage" }),
    validator("json", updateStudyYearInputSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.req.param("id");
        const { startYear, studyProgramSlug } = c.req.valid("json");

        const user = await db.query.user.findFirst({
            where: { id: userId },
            columns: { id: true },
        });

        if (!user) {
            throw new HTTPException(404, {
                message: `User "${userId}" not found`,
            });
        }

        await assertCanActOnUser(ctx, c.get("user").id, userId);

        const programmes = await listMemberStudyPrograms(ctx, userId);

        const target = studyProgramSlug
            ? programmes.find((p) => p.slug === studyProgramSlug)
            : programmes[0];

        if (studyProgramSlug && !target) {
            throw new HTTPException(400, {
                message:
                    `User "${userId}" has no tie to study programme ` +
                    `"${studyProgramSlug}". They belong to: ` +
                    (programmes.map((p) => p.slug).join(", ") || "none"),
            });
        }

        await db.transaction(async (tx) => {
            if (target) {
                const [updated] = await tx
                    .update(schema.studyProgramMembership)
                    .set({
                        startYear,
                        startYearSource: "manual",
                        updatedAt: new Date(),
                    })
                    .where(
                        and(
                            eq(schema.studyProgramMembership.userId, userId),
                            eq(
                                schema.studyProgramMembership.studyProgramId,
                                target.id,
                            ),
                        ),
                    )
                    .returning({
                        userId: schema.studyProgramMembership.userId,
                    });

                if (!updated && startYear !== null) {
                    await tx.insert(schema.studyProgramMembership).values({
                        userId,
                        studyProgramId: target.id,
                        startYear,
                        startYearSource: "manual",
                    });
                }
            }

            if (target?.isMaster) return;

            const doomed =
                target?.startYear !== null && target?.startYear !== undefined
                    ? [String(target.startYear)]
                    : (
                          await tx
                              .select({ slug: schema.group.slug })
                              .from(schema.group)
                              .where(
                                  sql`upper(${schema.group.type}) = 'STUDYYEAR'`,
                              )
                      ).map((g) => g.slug);

            if (doomed.length > 0) {
                await tx
                    .delete(schema.groupMembership)
                    .where(
                        and(
                            eq(schema.groupMembership.userId, userId),
                            inArray(schema.groupMembership.groupSlug, doomed),
                        ),
                    );
            }

            if (startYear === null) return;

            const slug = String(startYear);

            await tx
                .insert(schema.group)
                .values({
                    slug,
                    name: slug,
                    type: "STUDYYEAR",
                    finesInfo: "",
                    finesActivated: false,
                })
                .onConflictDoNothing();

            await tx
                .insert(schema.groupMembership)
                .values({ userId, groupSlug: slug, role: "member" })
                .onConflictDoNothing();
        });

        return c.json(
            {
                message:
                    startYear === null
                        ? "Cohort cleared"
                        : `Cohort set to ${startYear}`,
                startYear,
            },
            200,
        );
    },
);
