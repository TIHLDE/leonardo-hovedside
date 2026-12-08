import { schema } from "@leonardo/db";
import { desc, eq, ilike, or, sql } from "drizzle-orm";
import { validator } from "hono-openapi";
import type z from "zod";
import { serializeAlbum } from "~/lib/gallery";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuth } from "~/middleware/auth";
import {
    PaginationSchema,
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "~/middleware/pagination";
import { galleryListQuerySchema, galleryListResponseSchema } from "./schema";

export const listRoute = route().get(
    "/",
    describeRoute({
        tags: ["gallery"],
        summary: "List galleries",
        operationId: "listGalleries",
        description:
            "Get a paginated list of photo albums, newest first. Members only.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: galleryListResponseSchema,
            description: "OK",
        })
        .unauthorized({ description: "Authentication required" })
        .build(),
    requireAuth,
    validator("query", PaginationSchema.extend(galleryListQuerySchema.shape)),
    async (c) => {
        const { db } = c.get("ctx");
        const { page, pageSize, search } = c.req.valid("query");

        const where = search
            ? or(
                  ilike(schema.galleryAlbum.title, `%${search}%`),
                  ilike(schema.galleryAlbum.description, `%${search}%`),
              )
            : undefined;

        const totalCount = await db.$count(schema.galleryAlbum, where);
        const totalPages = getTotalPages(totalCount, pageSize);

        const pictureCounts = db
            .select({
                albumId: schema.galleryPicture.albumId,
                count: sql<number>`count(*)::int`.as("count"),
            })
            .from(schema.galleryPicture)
            .groupBy(schema.galleryPicture.albumId)
            .as("picture_counts");

        const rows = await db
            .select({
                album: schema.galleryAlbum,
                pictureCount: sql<number>`coalesce(${pictureCounts.count}, 0)`,
                event: {
                    id: schema.event.id,
                    title: schema.event.title,
                    slug: schema.event.slug,
                    start: schema.event.start,
                },
            })
            .from(schema.galleryAlbum)
            .leftJoin(
                pictureCounts,
                eq(pictureCounts.albumId, schema.galleryAlbum.id),
            )
            .leftJoin(
                schema.event,
                eq(schema.event.id, schema.galleryAlbum.eventId),
            )
            .where(where)
            .orderBy(desc(schema.galleryAlbum.createdAt))
            .limit(pageSize)
            .offset(getPageOffset(page, pageSize));

        return c.json({
            totalCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            items: rows.map((row) =>
                serializeAlbum(
                    row.album,
                    row.pictureCount,
                    row.event?.id ? row.event : null,
                ),
            ),
        } satisfies z.infer<typeof galleryListResponseSchema>);
    },
);
