import { schema } from "@leonardo/db";
import { HTTPException } from "hono/http-exception";
import { isMemberAudience } from "~/lib/auth";
import { canSeeArchivedNews } from "~/lib/news/middleware";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { captureAuth } from "../../middleware/auth";
import { newsArticleSchema, newsIdParamSchema } from "./schema";

export const getRoute = route().get(
    "/:id",
    describeRoute({
        tags: ["news"],
        summary: "Get news article",
        operationId: "getNews",
        description:
            "Get a single news article by ID. Public endpoint. An archived article is only visible to callers holding 'news:create', 'news:update' or 'news:manage'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: newsArticleSchema,
            description: "News article details",
        })
        .notFound({ description: "News article not found" })
        .build(),
    captureAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;

        const params = newsIdParamSchema.safeParse(c.req.param());
        if (!params.success) {
            throw new HTTPException(404, {
                message: "News article not found",
            });
        }
        const { id } = params.data;

        const newsArticle = await db.query.news.findFirst({
            where: { id },
            with: {
                creator: {
                    columns: {
                        id: true,
                        name: true,
                    },
                },
                reactions: {
                    with: {
                        user: {
                            columns: {
                                id: true,
                                name: true,
                            },
                        },
                    },
                },
            },
        });

        if (!newsArticle) {
            throw new HTTPException(404, {
                message: "News article not found",
            });
        }

        if (
            newsArticle.archivedAt &&
            !(await canSeeArchivedNews(ctx, c.get("user")?.id))
        ) {
            throw new HTTPException(404, {
                message: "News article not found",
            });
        }

        const viewer = c.get("user");
        if (isMemberAudience(viewer)) {
            return c.json(newsArticle);
        }

        return c.json({
            ...newsArticle,
            reactions: newsArticle.reactions.map((reaction) =>
                reaction.userId === viewer?.id
                    ? reaction
                    : { ...reaction, userId: null, user: null },
            ),
        });
    },
);
