import { defineRelationsPart } from "drizzle-orm";
import {
    bigint,
    pgEnum,
    pgTableCreator,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

export const assetStatusVariants = ["staged", "ready"] as const;
export const assetStatus = pgEnum("asset_status", assetStatusVariants);

export const assetVisibilityVariants = ["public", "private"] as const;
export const assetVisibility = pgEnum(
    "asset_visibility",
    assetVisibilityVariants,
);

const pgTable = pgTableCreator((name) => `asset_${name}`);

export const asset = pgTable("file", {
    id: uuid("id").primaryKey().defaultRandom(),
    key: text("key").notNull().unique(),
    originalFilename: varchar("original_filename", { length: 512 }).notNull(),
    contentType: varchar("content_type", { length: 255 }),
    size: bigint("size", { mode: "number" }).notNull(),
    uploadedById: text("uploaded_by_id").references(() => user.id, {
        onDelete: "set null",
    }),
    ...timestamps,
    status: assetStatus("status").notNull().default("staged"),
    promotedAt: timestamp("promoted_at"),
    visibility: assetVisibility("visibility").notNull().default("public"),
});
export type Asset = typeof asset.$inferSelect;
export type NewAsset = typeof asset.$inferInsert;

export const assetRelations = defineRelationsPart({ asset, user }, (r) => ({
    asset: {
        uploadedBy: r.one.user({
            from: r.asset.uploadedById,
            to: r.user.id,
        }),
    },
}));
