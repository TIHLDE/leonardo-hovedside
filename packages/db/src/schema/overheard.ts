import { defineRelationsPart } from "drizzle-orm";
import {
    index,
    pgEnum,
    pgTableCreator,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

export const overheardStatusVariants = [
    "pending",
    "approved",
    "rejected",
] as const;
export const overheardStatus = pgEnum(
    "overheard_status",
    overheardStatusVariants,
);

const pgTable = pgTableCreator((name) => `overheard_${name}`);

export const overheardQuote = pgTable(
    "quote",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        text: varchar("text", { length: 500 }).notNull(),
        saidBy: varchar("said_by", { length: 100 }),
        status: overheardStatus("status").notNull().default("pending"),
        reviewedAt: timestamp("reviewed_at"),
        reviewedById: text("reviewed_by_user_id").references(() => user.id, {
            onDelete: "set null",
        }),
        ...timestamps,
    },
    (table) => [
        index("overheard_quote_status_reviewed_at_idx").on(
            table.status,
            table.reviewedAt,
        ),
    ],
);
export type OverheardQuote = typeof overheardQuote.$inferSelect;

export const overheardRelations = defineRelationsPart(
    { overheardQuote, user },
    (r) => ({
        overheardQuote: {
            reviewer: r.one.user({
                from: r.overheardQuote.reviewedById,
                to: r.user.id,
            }),
        },
    }),
);
