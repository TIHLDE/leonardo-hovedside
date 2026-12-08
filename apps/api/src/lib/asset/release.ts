import type { DbRelations } from "@leonardo/db";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { StorageService } from "~/lib/storage";
import { assetKeyFromUrl, deleteAsset } from "./index";
import { findAssetReferences } from "./references";

type AssetContext = {
    db: NodePgDatabase<DbRelations>;
    bucket: StorageService;
};

export async function releaseAssetUrls(
    ctx: AssetContext,
    urls: (string | null | undefined)[],
): Promise<void> {
    await releaseAssetKeys(
        ctx,
        urls.map((url) => (url ? assetKeyFromUrl(url) : null)),
    );
}

export async function releaseAssetKeys(
    ctx: AssetContext,
    rawKeys: (string | null | undefined)[],
): Promise<void> {
    const keys = [
        ...new Set(rawKeys.filter((key): key is string => Boolean(key))),
    ];
    if (keys.length === 0) return;

    try {
        const referenced = await findAssetReferences(ctx.db, keys);

        for (const key of keys) {
            if (referenced.has(key)) continue;
            await deleteAsset(ctx.bucket, key);
        }
    } catch (error) {
        console.error(
            `Failed to delete unreferenced assets ${keys.join(", ")}:`,
            error,
        );
    }
}

export async function releaseReplacedAssetUrls(
    ctx: AssetContext,
    pairs: [string | null, string | null | undefined][],
): Promise<void> {
    await releaseAssetUrls(
        ctx,
        pairs
            .filter(
                ([previous, next]) => next !== undefined && next !== previous,
            )
            .map(([previous]) => previous),
    );
}
