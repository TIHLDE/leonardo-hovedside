import { defineRelationsPart } from "drizzle-orm";
import {
    boolean,
    pgTableCreator,
    primaryKey,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

const pgTable = pgTableCreator((name) => `news_${name}`);

export const news = pgTable("news", {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 200 }).notNull(),
    header: varchar("header", { length: 200 }).notNull(),
    body: text("body").notNull(),
    imageUrl: text("image_url"),
    imageAlt: varchar("image_alt", { length: 255 }),
    createdById: text("created_by_user_id").references(() => user.id, {
        onDelete: "set null",
    }),
    emojisAllowed: boolean("emojis_allowed").default(false).notNull(),
    ...timestamps,
    archivedAt: timestamp("archived_at"),
});
export const newsReaction = pgTable(
    "reaction",
    {
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        newsId: uuid("news_id")
            .notNull()
            .references(() => news.id, {
                onDelete: "cascade",
            }),
        emoji: varchar("emoji", { length: 32 }).notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.newsId],
        }),
    ],
);

export const newsRelations = defineRelationsPart(
    { news, newsReaction, user },
    (r) => ({
        news: {
            creator: r.one.user({
                from: r.news.createdById,
                to: r.user.id,
            }),
            reactions: r.many.newsReaction({
                from: r.news.id,
                to: r.newsReaction.newsId,
            }),
        },
        newsReaction: {
            user: r.one.user({
                from: r.newsReaction.userId,
                to: r.user.id,
                optional: false,
            }),
            news: r.one.news({
                from: r.newsReaction.newsId,
                to: r.news.id,
                optional: false,
            }),
        },
    }),
);
