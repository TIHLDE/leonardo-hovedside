import { schema } from "@leonardo/db";
import { type SQL, sql } from "drizzle-orm";
import type { PgColumn } from "drizzle-orm/pg-core";
import type { AppContext } from "~/lib/ctx";

const answers = new Map<string, boolean>();

function pointsAtKey(column: PgColumn, key: string): SQL {
    const url = `/api/assets/${key}`;
    return sql`right(${column}, ${url.length}) = ${url}`;
}

export async function isMemberReadableAsset(
    ctx: AppContext,
    key: string,
): Promise<boolean> {
    const cached = answers.get(key);
    if (cached !== undefined) return cached;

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
        ctx.db
            .select({ found: schema.user.id })
            .from(schema.user)
            .where(pointsAtKey(schema.user.image, key))
            .limit(1),
    ];

    for (const source of sources) {
        if ((await source).length > 0) {
            answers.set(key, true);
            return true;
        }
    }

    return false;
}

export const clearMemberReadableCache = () => answers.clear();
