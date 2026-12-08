import { schema } from "@leonardo/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { assertCanActOnUser } from "~/lib/user/rank";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import { updateStudyInputSchema, updateStudyResponseSchema } from "../schema";

export const updateStudyRoute = route().patch(
    "/:id/study",
    describeRoute({
        tags: ["users"],
        summary: "Correct a member's study programme",
        operationId: "updateUserStudy",
        description:
            "Move a member to another STUDY group, replacing the one they have. Null removes it. Requires 'users:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateStudyResponseSchema,
            description: "Study programme updated",
        })
        .badRequest({ description: "No STUDY group with that slug" })
        .notFound({ description: "User not found" })
        .unauthorized()
        .forbidden({ description: "Requires users:manage" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:manage" }),
    validator("json", updateStudyInputSchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.req.param("id");
        const { studyProgramSlug } = c.req.valid("json");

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

        let target: { slug: string; name: string } | null = null;

        if (studyProgramSlug !== null) {
            const group = await db.query.group.findFirst({
                where: { slug: studyProgramSlug },
                columns: { slug: true, name: true, type: true },
            });

            if (!group || group.type.toLowerCase() !== "study") {
                throw new HTTPException(400, {
                    message: `No study programme with slug "${studyProgramSlug}"`,
                });
            }

            target = { slug: group.slug, name: group.name };
        }

        await db.transaction(async (tx) => {
            const studySlugs = await tx
                .select({ slug: schema.group.slug })
                .from(schema.group)
                .where(sql`upper(${schema.group.type}) = 'STUDY'`);

            if (studySlugs.length > 0) {
                await tx.delete(schema.groupMembership).where(
                    and(
                        eq(schema.groupMembership.userId, userId),
                        inArray(
                            schema.groupMembership.groupSlug,
                            studySlugs.map((g) => g.slug),
                        ),
                    ),
                );
            }

            if (!target) return;

            await tx
                .insert(schema.groupMembership)
                .values({ userId, groupSlug: target.slug, role: "member" })
                .onConflictDoNothing();
        });

        return c.json(
            {
                message: target
                    ? `Study programme set to ${target.name}`
                    : "Study programme cleared",
                studyProgram: target?.name ?? null,
                studyProgramSlug: target?.slug ?? null,
            },
            200,
        );
    },
);
