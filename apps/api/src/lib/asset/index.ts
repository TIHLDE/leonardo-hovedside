import { type DbRelations, schema } from "@leonardo/db";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { HTTPAppException } from "~/lib/errors";
import type { StorageService } from "~/lib/storage";
import { IMAGE_VARIANT_WIDTHS, imageVariantKey } from "./image";

export const MAX_FILE_SIZE = 50 * 1024 * 1024;

export const ALLOWED_MIME_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "application/pdf",
] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export function isAllowedMimeType(
    mimeType: string,
): mimeType is AllowedMimeType {
    return ALLOWED_MIME_TYPES.includes(mimeType as AllowedMimeType);
}

export async function getStagedAssetsForCleanup(
    db: NodePgDatabase<DbRelations>,
    cutoffDate: Date,
    limit = 100,
): Promise<schema.Asset[]> {
    return db.query.asset.findMany({
        where: { status: "staged", createdAt: { lt: cutoffDate } },
        limit,
        orderBy: { createdAt: "asc" },
    });
}

export function assetKeyFromUrl(url: string): string | null {
    try {
        const { pathname } = new URL(url);
        const marker = "/api/assets/";
        const index = pathname.indexOf(marker);
        if (index === -1) return null;

        const key = decodeURIComponent(
            pathname.slice(index + marker.length),
        ).trim();
        return key.length > 0 ? key : null;
    } catch {
        return null;
    }
}

export async function promoteAssetUrls(
    bucket: StorageService,
    urls: (string | null | undefined)[],
): Promise<void> {
    for (const url of urls) {
        const key = url ? assetKeyFromUrl(url) : null;
        if (key) await bucket.promoteAsset(key);
    }
}

export async function claimPrivateAssetUrls(
    bucket: StorageService,
    userId: string,
    urls: (string | null | undefined)[],
    alreadyClaimed: (string | null | undefined)[] = [],
): Promise<void> {
    const kept = new Set(
        alreadyClaimed.map((url) => (url ? assetKeyFromUrl(url) : null)),
    );

    for (const url of urls) {
        const key = url ? assetKeyFromUrl(url) : null;
        if (!key || kept.has(key)) continue;

        const asset = await bucket.getAsset(key);
        if (
            !asset ||
            asset.status !== "staged" ||
            asset.uploadedById !== userId
        ) {
            throw HTTPAppException.BadRequest(
                "Bildet må lastes opp på nytt før det kan brukes her.",
            );
        }

        await bucket.promoteAsset(key);
        await bucket.setAssetVisibility(key, "private");
    }
}

export async function deleteAsset(
    bucket: StorageService,
    key: string,
): Promise<void> {
    await bucket.delete(key);

    for (const width of IMAGE_VARIANT_WIDTHS) {
        await bucket.deleteObject(imageVariantKey(key, width));
    }
}

export function generateAssetKey(originalFilename: string): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const uuid = crypto.randomUUID();

    const sanitized = originalFilename
        .split(/[/\\]/)
        .pop()
        ?.replace(/[^a-zA-Z0-9._-]/g, "_")
        .substring(0, 100);

    return `uploads/${year}/${month}/${uuid}_${sanitized}`;
}
