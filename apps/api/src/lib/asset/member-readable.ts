import { schema } from "@leonardo/db";
import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { AppContext } from "~/lib/ctx";

const CACHE_MS = 5 * 60 * 1000;
const answers = new Map<string, number>();

function pointsAtKey(column: PgColumn, key: string): SQL {
    const url = `/api/assets/${key}`;
    return sql`right(${column}, ${url.length}) = ${url}`;
}

export async function isMemberReadableAsset(
    ctx: AppContext,
    key: string,
): Promise<boolean> {
    const readableUntil = answers.get(key);
    if (readableUntil !== undefined && readableUntil > Date.now()) return true;

    const sources = [
        ctx.db
            .select({ found: schema.galleryPicture.id })
            .from(schema.galleryPicture)
            .where(pointsAtKey(schema.galleryPicture.imageUrl, key))
            .limit(1),
        ctx.db
            .select({ found: schema.galleryAlbum.id })
            .from(schema.galleryAlbum)
            .where(pointsAtKey(schema.galleryAlbum.imageUrl, key))
            .limit(1),
        ctx.db
            .select({ found: schema.userSettings.userId })
            .from(schema.userSettings)
            .where(pointsAtKey(schema.userSettings.imageUrl, key))
            .limit(1),
    ];

    for (const source of sources) {
        if ((await source).length > 0) {
            answers.set(key, Date.now() + CACHE_MS);
            return true;
        }
    }

    return false;
}

export const clearMemberReadableCache = () => answers.clear();
