import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { isNewsCreator } from "~/lib/news/middleware";
import { promoteAssetUrls } from "~/lib/asset";
import { releaseReplacedAssetUrls } from "~/lib/asset/release";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import {
    newsArticleSchema,
    newsIdParamSchema,
    updateNewsSchema,
} from "./schema";

export const updateRoute = route().patch(
    "/:id",
    describeRoute({
        tags: ["news"],
        summary: "Update news article",
        operationId: "updateNews",
        description:
            "Update a news article, including archiving and restoring it via `archived`. Requires 'news:update' or 'news:manage', held globally or for any single group, or being the creator.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: newsArticleSchema,
            description: "News article updated successfully",
        })
        .forbidden({ description: "Insufficient permissions" })
        .notFound({ description: "News article not found" })
        .build(),
    requireAuth,
    validator("param", newsIdParamSchema),
    requireAccess({
        permission: ["news:update", "news:manage"],
        scope: (c) => `news-${c.req.param("id")}`,
        ownership: { param: "id", check: isNewsCreator },
    }),
    validator("json", updateNewsSchema),
    async (c) => {
        const { archived, ...body } = c.req.valid("json");
        const ctx = c.get("ctx");
        const { db, bucket } = ctx;
        const { id } = c.req.valid("param");

        const newsArticle = await db.query.news.findFirst({
            where: { id },
        });

        if (!newsArticle) {
            throw new HTTPException(404, {
                message: "News article not found",
            });
        }

        const [updatedNews] = await db
            .update(schema.news)
            .set({
                ...body,
                ...(archived === undefined
                    ? {}
                    : {
                          archivedAt: archived
                              ? (newsArticle.archivedAt ?? new Date())
                              : null,
                      }),
            })
            .where(eq(schema.news.id, id))
            .returning();

        await promoteAssetUrls(bucket, [body.imageUrl]);

        await releaseReplacedAssetUrls(ctx, [
            [newsArticle.imageUrl, body.imageUrl],
        ]);

        return c.json(updatedNews);
    },
);
