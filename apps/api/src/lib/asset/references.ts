import { type DbRelations, schema } from "@leonardo/db";
import {
    type SQL,
    getTableName,
    inArray,
    isNotNull,
    like,
    or,
    sql,
} from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { AnyPgColumn, PgTable } from "drizzle-orm/pg-core";
import { assetKeyFromUrl } from "./index";

export const ASSET_REFERENCE_COLUMNS: AssetReference[] = [
    ref(schema.event, schema.event.imageUrl),
    ref(schema.news, schema.news.imageUrl),
    ref(schema.jobPost, schema.jobPost.imageUrl),
    ref(schema.galleryAlbum, schema.galleryAlbum.imageUrl),
    ref(schema.galleryPicture, schema.galleryPicture.imageUrl),
    ref(schema.toddel, schema.toddel.imageUrl),
    ref(schema.toddel, schema.toddel.pdfUrl),
    ref(schema.group, schema.group.imageUrl),
    ref(schema.group, schema.group.logoUrl),
    ref(schema.fine, schema.fine.image),
    ref(schema.userSettings, schema.userSettings.imageUrl),
    ref(schema.user, schema.user.image),
    ref(schema.banner, schema.banner.url),
    ref(schema.application, schema.application.pdfAssetKey),
    ref(schema.applicationAttachment, schema.applicationAttachment.assetKey),
];

export const NON_ASSET_COLUMNS: Record<string, string> = {
    "asset_file.key": "the asset itself, not a reference to one",
    "asset_file.original_filename": "a display name, not a key",
    "gallery_picture.source_url": "link to where the picture came from",
    "user_settings.github_url": "external profile",
    "user_settings.linkedin_url": "external profile",
    "event_registration.allow_photo": "a consent flag, not a picture",
    "event_vipps_webhook.url": "vår egen webhook-adresse hos Vipps",
    "auth_jwks.public_key": "signing key",
    "auth_jwks.private_key": "signing key",
    "auth_oauth_client.uri": "OAuth client metadata",
    "auth_oauth_client.redirect_uris": "OAuth redirects",
    "auth_oauth_client.post_logout_redirect_uris": "OAuth redirects",
    "auth_oauth_client.backchannel_logout_uri": "OAuth logout endpoint",
    "auth_oauth_client.jwks_uri": "OAuth client signing keys",
};

export type AssetReference = {
    table: PgTable;
    column: AnyPgColumn;
    label: string;
};

function ref(table: PgTable, column: AnyPgColumn): AssetReference {
    return { table, column, label: `${getTableName(table)}.${column.name}` };
}

export async function findAssetReferences(
    db: NodePgDatabase<DbRelations>,
    keys: string[],
): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    if (keys.length === 0) return found;

    for (const { table, column, label } of ASSET_REFERENCE_COLUMNS) {
        const matches: SQL[] = [
            inArray(column, keys),
            ...keys.map((key) => like(column, `%/api/assets/${key}`)),
        ];

        const rows = await db
            .select({ value: sql<string>`${column}` })
            .from(table)
            .where(or(...matches));

        for (const { value } of rows) {
            if (!value) continue;
            const key = assetKeyFromUrl(value) ?? value;
            if (!found.has(key)) found.set(key, label);
        }
    }

    return found;
}

export async function collectReferencedAssetKeys(
    db: NodePgDatabase<DbRelations>,
): Promise<Map<string, string>> {
    const referenced = new Map<string, string>();

    for (const { table, column, label } of ASSET_REFERENCE_COLUMNS) {
        const rows = await db
            .select({ value: sql<string>`${column}` })
            .from(table)
            .where(isNotNull(column));

        for (const { value } of rows) {
            if (!value) continue;
            const key = assetKeyFromUrl(value) ?? value;
            if (!referenced.has(key)) referenced.set(key, label);
        }
    }

    return referenced;
}
