import { defineRelationsPart } from "drizzle-orm";
import {
    boolean,
    index,
    pgEnum,
    pgTable,
    primaryKey,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

export const feedbackTypeVariants = ["idea", "bug"] as const;

export const feedbackType = pgEnum("feedback_type", feedbackTypeVariants);

export type FeedbackType = (typeof feedbackType)["enumValues"][number];

export const feedbackStatusVariants = [
    "open",
    "in_progress",
    "closed",
    "rejected",
] as const;

export const feedbackStatus = pgEnum("feedback_status", feedbackStatusVariants);

export type FeedbackStatus = (typeof feedbackStatus)["enumValues"][number];

export const feedback = pgTable(
    "feedback_item",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        type: feedbackType("type").notNull(),
        status: feedbackStatus("status").notNull().default("open"),
        title: varchar("title", { length: 100 }).notNull(),
        description: text("description").notNull().default(""),
        authorId: text("author_id").references(() => user.id, {
            onDelete: "set null",
        }),
        ...timestamps,
        isAnonymous: boolean("is_anonymous").notNull().default(true),
        rejectionReason: text("rejection_reason"),
    },
    (t) => [index("feedback_item_created_at_idx").on(t.createdAt)],
);

export const feedbackVoteValueVariants = ["up", "down"] as const;

export const feedbackVoteValue = pgEnum(
    "feedback_vote_value",
    feedbackVoteValueVariants,
);

export type FeedbackVoteValue =
    (typeof feedbackVoteValue)["enumValues"][number];

export const feedbackVote = pgTable(
    "feedback_vote",
    {
        feedbackId: uuid("feedback_id")
            .notNull()
            .references(() => feedback.id, {
                onDelete: "cascade",
            }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        value: feedbackVoteValue("value").notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (t) => [
        primaryKey({
            columns: [t.feedbackId, t.userId],
        }),
    ],
);

export const feedbackComment = pgTable(
    "feedback_comment",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        feedbackId: uuid("feedback_id")
            .notNull()
            .references(() => feedback.id, {
                onDelete: "cascade",
            }),
        authorId: text("author_id").references(() => user.id, {
            onDelete: "set null",
        }),
        body: text("body").notNull(),
        ...timestamps,
    },
    (t) => [
        index("feedback_comment_feedback_id_created_at_idx").on(
            t.feedbackId,
            t.createdAt,
        ),
    ],
);
export type Feedback = typeof feedback.$inferSelect;
export type FeedbackVote = typeof feedbackVote.$inferSelect;
export type FeedbackComment = typeof feedbackComment.$inferSelect;

export const feedbackRelations = defineRelationsPart(
    { feedback, feedbackComment, feedbackVote, user },
    (r) => ({
        feedback: {
            author: r.one.user({
                from: r.feedback.authorId,
                to: r.user.id,
            }),
            votes: r.many.feedbackVote({
                from: r.feedback.id,
                to: r.feedbackVote.feedbackId,
            }),
            comments: r.many.feedbackComment({
                from: r.feedback.id,
                to: r.feedbackComment.feedbackId,
            }),
        },
        feedbackComment: {
            feedback: r.one.feedback({
                from: r.feedbackComment.feedbackId,
                to: r.feedback.id,
                optional: false,
            }),
            author: r.one.user({
                from: r.feedbackComment.authorId,
                to: r.user.id,
            }),
        },
        feedbackVote: {
            feedback: r.one.feedback({
                from: r.feedbackVote.feedbackId,
                to: r.feedback.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.feedbackVote.userId,
                to: r.user.id,
                optional: false,
            }),
        },
    }),
);
