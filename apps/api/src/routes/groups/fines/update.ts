import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { claimPrivateAssetUrls } from "~/lib/asset";
import { releaseReplacedAssetUrls } from "~/lib/asset/release";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { isValidUUID } from "~/lib/validation/uuid";
import { requireAuth } from "~/middleware/auth";
import { canUpdateFines, canViewFines, requireFinesGroup } from "./permissions";
import { updateFineResponseSchema, updateFineSchema } from "./schema";

export const updateFineRoute = route().patch(
    "/:groupSlug/fines/:fineId",
    describeRoute({
        tags: ["fines"],
        summary: "Partially update fine",
        operationId: "updateFine",
        description:
            "Partially update a fine. Only provided fields will be updated. Current members can add a defense to their own fines; someone who has left the group can read their fines but no longer write to them. Fines admins (botsjef) and group leaders can update status, approve/reject fines, and edit the reason, amount, paragraph and picture.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateFineResponseSchema,
            description: "Fine updated successfully",
        })
        .badRequest({ description: "Invalid status transition" })
        .forbidden({ description: "Not authorized to update this fine" })
        .notFound({ description: "Fine or group not found" })
        .build(),
    requireAuth,
    validator("json", updateFineSchema),
    async (c) => {
        const body = c.req.valid("json");
        const fineId = c.req.param("fineId");
        const groupSlug = c.req.param("groupSlug");
        const ctx = c.get("ctx");
        const { db, bucket } = ctx;
        const user = c.get("user");

        if (!isValidUUID(fineId)) {
            throw new HTTPException(404, {
                message: `Fine with ID "${fineId}" not found`,
            });
        }

        const fine = await db
            .select()
            .from(schema.fine)
            .where(eq(schema.fine.id, fineId))
            .limit(1)
            .then((res) => res[0]);

        if (!fine) {
            throw new HTTPException(404, {
                message: `Fine with ID "${fineId}" not found`,
            });
        }

        if (fine.groupSlug !== groupSlug) {
            throw new HTTPException(404, {
                message: `Fine does not belong to group "${groupSlug}"`,
            });
        }

        const group = await requireFinesGroup(ctx, groupSlug);

        const isOwner = fine.userId === user.id;

        if (body.status) {
            if (!(await canUpdateFines(ctx, user.id, group))) {
                throw new HTTPException(403, {
                    message:
                        "Only the fines admin or the group's leader can change fine status",
                });
            }
        }

        if (body.image !== undefined) {
            if (!(await canUpdateFines(ctx, user.id, group))) {
                throw new HTTPException(403, {
                    message:
                        "Only the fines admin or the group's leader can change the evidence picture",
                });
            }
        }

        const editsFine =
            body.reason !== undefined ||
            body.amount !== undefined ||
            body.lawId !== undefined;

        if (editsFine && !(await canUpdateFines(ctx, user.id, group))) {
            throw new HTTPException(403, {
                message:
                    "Only the fines admin or the group's leader can edit a fine",
            });
        }

        if (body.lawId) {
            const law = await db
                .select({ groupSlug: schema.groupLaw.groupSlug })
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

        if (body.defense !== undefined) {
            if (!isOwner) {
                throw new HTTPException(403, {
                    message: "Only the fine recipient can add a defense",
                });
            }

            if (!(await canViewFines(ctx, user.id, group))) {
                throw new HTTPException(403, {
                    message:
                        "Only a current member can write a defense for their fine",
                });
            }
        }

        if (!isOwner && !(await canUpdateFines(ctx, user.id, group))) {
            throw new HTTPException(403, {
                message: "Not authorized to update this fine",
            });
        }

        const updateData: {
            updatedAt: Date;
            defense?: string;
            reason?: string;
            amount?: number;
            lawId?: string | null;
            image?: string | null;
            status?: "pending" | "approved" | "paid" | "rejected";
            approvedAt?: Date;
            approvedByUserId?: string;
            paidAt?: Date;
        } = {
            updatedAt: new Date(),
        };

        if (body.defense !== undefined) {
            updateData.defense = body.defense;
        }

        if (body.reason !== undefined) {
            updateData.reason = body.reason;
        }

        if (body.amount !== undefined) {
            updateData.amount = body.amount;
        }

        if (body.lawId !== undefined) {
            updateData.lawId = body.lawId;
        }

        if (body.image !== undefined) {
            await claimPrivateAssetUrls(
                bucket,
                user.id,
                [body.image],
                [fine.image],
            );
            updateData.image = body.image;
        }

        if (body.status !== undefined) {
            updateData.status = body.status;

            if (body.status === "approved") {
                updateData.approvedAt = new Date();
                updateData.approvedByUserId = user.id;
            } else if (body.status === "paid") {
                updateData.paidAt = new Date();
            }
        }

        await db
            .update(schema.fine)
            .set(updateData)
            .where(eq(schema.fine.id, fineId));

        await releaseReplacedAssetUrls(ctx, [[fine.image, body.image]]);

        return c.json({ message: "Fine updated successfully" }, 200);
    },
);
