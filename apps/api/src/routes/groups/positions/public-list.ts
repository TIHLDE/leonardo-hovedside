import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { assertGroupVisible } from "~/lib/group";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import { publicPositionListSchema } from "./schema";

export const listPublicPositionsRoute = route().get(
    "/:groupSlug/positions/public",
    describeRoute({
        tags: ["positions"],
        summary: "List a group's positions publicly",
        operationId: "listPublicGroupPositions",
        description:
            "The verv of a public group in their set order, with the holders' names and pictures and the verv's shared e-mail. Permissions are left out. Used for the board page, so it needs no login. A private group answers 403.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: publicPositionListSchema,
            description: "Positions with their holders",
        })
        .notFound({ description: "Group not found" })
        .forbidden({ description: "The group is private" })
        .build(),
    async (c) => {
        const ctx = c.get("ctx");
        const groupSlug = c.req.param("groupSlug");

        const [group] = await ctx.db
            .select({ slug: schema.group.slug, type: schema.group.type })
            .from(schema.group)
            .where(eq(schema.group.slug, groupSlug))
            .limit(1);

        if (!group) {
            throw new HTTPException(404, {
                message: `Group with slug "${groupSlug}" not found`,
            });
        }

        await assertGroupVisible(ctx, group, null);

        const positions = await ctx.db.query.groupPosition.findMany({
            where: { groupSlug },
            with: {
                holders: {
                    with: {
                        user: {
                            columns: { name: true },
                            extras: userImageExtra,
                        },
                    },
                    orderBy: { createdAt: "asc" },
                },
            },
            orderBy: { sortOrder: "asc", name: "asc" },
        });

        return c.json(
            positions.map((position) => ({
                id: position.id,
                name: position.name,
                description: position.description,
                contactEmail: position.contactEmail,
                holders: position.holders.map((holder) => ({
                    name: holder.user.name,
                    image: holder.user.image,
                })),
            })),
        );
    },
);
