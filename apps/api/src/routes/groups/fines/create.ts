import { hasPermission } from "@leonardo/auth/rbac";
import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { claimPrivateAssetUrls } from "~/lib/asset";
import { sendNotification } from "~/lib/notification";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import { requireAuth } from "~/middleware/auth";
import { isFinesEligibleMember } from "./permissions";
import { createFineSchema, fineSchema } from "./schema";
import { serializeFineLaw } from "./serialize";

export const createFineRoute = route().post(
    "/:groupSlug/fines",
    describeRoute({
        tags: ["fines"],
        summary: "Create fine",
        operationId: "createFine",
        description:
            "Create a new fine for a group member. Requires being a member of the group (bøter follow membership, not permissions). Root may fine across groups.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: fineSchema,
            description: "Fine created successfully",
        })
        .badRequest({
            description: "Invalid input or fines not activated for group",
        })
        .forbidden({
            description: "Not authorized to create fines for this group",
        })
        .notFound({ description: "Group or user not found" })
        .build(),
    requireAuth,
    validator("json", createFineSchema),
    async (c) => {
        const body = c.req.valid("json");
        const ctx = c.get("ctx");
        const { db, bucket } = ctx;
        const user = c.get("user");
        const groupSlug = c.req.param("groupSlug");

        if (body.groupSlug !== groupSlug) {
            throw new HTTPException(400, {
                message: `Body group "${body.groupSlug}" does not match the group in the URL "${groupSlug}"`,
            });
        }

        const group = await db
            .select()
            .from(schema.group)
            .where(eq(schema.group.slug, groupSlug))
            .limit(1)
            .then((res) => res[0]);

        if (!group) {
            throw new HTTPException(404, {
                message: `Group with slug "${groupSlug}" not found`,
            });
        }

        if (!group.finesActivated) {
            throw new HTTPException(400, {
                message: `Fines are not activated for group "${groupSlug}"`,
            });
        }

        const isPrivileged =
            group.finesAdminId === user.id ||
            (await hasPermission(ctx, user.id, "root"));

        if (
            !isPrivileged &&
            !(await isFinesEligibleMember(ctx, user.id, group))
        ) {
            throw new HTTPException(403, {
                message: `Only members of group "${groupSlug}" can give fines in it`,
            });
        }

        const targetUser = await db
            .select()
            .from(schema.user)
            .where(eq(schema.user.id, body.userId))
            .limit(1)
            .then((res) => res[0]);

        if (!targetUser) {
            throw new HTTPException(404, {
                message: `User with ID "${body.userId}" not found`,
            });
        }

        if (!(await isFinesEligibleMember(ctx, body.userId, group))) {
            throw new HTTPException(400, {
                message: `User "${body.userId}" is not a member of group "${groupSlug}"`,
            });
        }

        if (body.lawId) {
            const law = await db
                .select()
                .from(schema.groupLaw)
                .where(eq(schema.groupLaw.id, body.lawId))
                .limit(1)
                .then((res) => res[0]);

            if (!law || law.groupSlug !== groupSlug) {
                throw new HTTPException(404, {
                    message: `Law with ID "${body.lawId}" not found in group "${groupSlug}"`,
                });
            }
        }

        await claimPrivateAssetUrls(bucket, user.id, [body.image]);

        const [created] = await db
            .insert(schema.fine)
            .values({
                ...body,
                createdByUserId: user.id,
                status: "pending",
            })
            .returning();

        if (!created) {
            throw new HTTPException(500, { message: "Failed to create fine" });
        }

        const newFine = await db.query.fine.findFirst({
            where: { id: created.id },
            with: {
                user: {
                    columns: { id: true, name: true },
                    extras: userImageExtra,
                },
                createdByUser: {
                    columns: { id: true, name: true },
                    extras: userImageExtra,
                },
                law: { columns: { id: true, paragraph: true, title: true } },
            },
        });

        if (!newFine) {
            throw new HTTPException(500, {
                message: "Fine was created but could not be read back",
            });
        }

        const offence = newFine.law
            ? `paragraf "${Number(newFine.law.paragraph).toFixed(2)} ${newFine.law.title}"`
            : `"${newFine.reason}"`;

        const giver = newFine.createdByUser?.name ?? "Noen";
        const notification =
            newFine.amount < 0
                ? {
                      title: `Du har fått bøter trukket fra i "${group.name}"`,
                      description: `${giver} har trukket fra ${Math.abs(newFine.amount)} bøter med ${offence} i gruppen ${group.name}`,
                  }
                : {
                      title: `Du har fått en bot i "${group.name}"`,
                      description: `${giver} har gitt deg ${newFine.amount} bøter for å ha brutt ${offence} i gruppen ${group.name}`,
                  };

        try {
            await sendNotification(
                {
                    userId: newFine.userId,
                    ...notification,
                    link: `/grupper/${groupSlug}/boter`,
                },
                ctx,
            );
        } catch (error) {
            c.get("logger")?.error(
                { err: error, fineId: newFine.id, groupSlug },
                "Failed to send fine notification",
            );
        }

        return c.json(serializeFineLaw(newFine), 201);
    },
);
