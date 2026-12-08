import {
    date,
    integer,
    pgTableCreator,
    text,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";

const pgTable = pgTableCreator((name) => `toddel_${name}`);

export const toddel = pgTable("issue", {
    edition: integer("edition").primaryKey(),
    title: varchar("title", { length: 200 }).notNull(),
    imageUrl: text("image_url"),
    pdfUrl: text("pdf_url").notNull(),
    publishedAt: date("published_at").notNull(),
    ...timestamps,
});

export type Toddel = typeof toddel.$inferSelect;
