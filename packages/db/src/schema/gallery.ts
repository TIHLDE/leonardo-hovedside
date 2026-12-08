import { defineRelationsPart } from "drizzle-orm";
import {
    index,
    pgTableCreator,
    text,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";
import { event } from "./event";

const pgTable = pgTableCreator((name) => `gallery_${name}`);

export const galleryAlbum = pgTable("album", {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: varchar("slug", { length: 80 }).notNull().unique(),
    title: varchar("title", { length: 100 }).notNull(),
    description: text("description"),

    imageUrl: text("image_url"),
    imageAlt: varchar("image_alt", { length: 200 }),

    eventId: uuid("event_id").references(() => event.id, {
        onDelete: "set null",
    }),

    createdById: text("created_by_user_id").references(() => user.id, {
        onDelete: "set null",
    }),

    ...timestamps,
});
export const galleryPicture = pgTable(
    "picture",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        albumId: uuid("album_id")
            .notNull()
            .references(() => galleryAlbum.id, {
                onDelete: "cascade",
            }),
        imageUrl: text("image_url").notNull(),

        sourceUrl: text("source_url"),

        imageAlt: varchar("image_alt", { length: 200 }),
        title: varchar("title", { length: 100 }),
        description: text("description"),
        ...timestamps,
    },
    (t) => [index("gallery_picture_album_id_idx").on(t.albumId)],
);
export type GalleryAlbum = typeof galleryAlbum.$inferSelect;
export type NewGalleryAlbum = typeof galleryAlbum.$inferInsert;
export type GalleryPicture = typeof galleryPicture.$inferSelect;
export type NewGalleryPicture = typeof galleryPicture.$inferInsert;

export const galleryRelations = defineRelationsPart(
    { galleryAlbum, galleryPicture, user, event },
    (r) => ({
        galleryAlbum: {
            creator: r.one.user({
                from: r.galleryAlbum.createdById,
                to: r.user.id,
            }),
            event: r.one.event({
                from: r.galleryAlbum.eventId,
                to: r.event.id,
            }),
            pictures: r.many.galleryPicture({
                from: r.galleryAlbum.id,
                to: r.galleryPicture.albumId,
            }),
        },
        galleryPicture: {
            album: r.one.galleryAlbum({
                from: r.galleryPicture.albumId,
                to: r.galleryAlbum.id,
                optional: false,
            }),
        },
    }),
);
