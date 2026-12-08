import { defineRelationsPart } from "drizzle-orm";
import {
    boolean,
    pgEnum,
    pgTableCreator,
    primaryKey,
    text,
    timestamp,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

const pgTable = pgTableCreator((name) => `user_${name}`);

export const genderVariants = ["male", "female", "other"] as const;

export const gender = pgEnum("user_gender", genderVariants);

export type Gender = (typeof genderVariants)[number];

export const userSettings = pgTable("settings", {
    userId: text("user_id")
        .primaryKey()
        .references(() => user.id, {
            onDelete: "cascade",
        }),
    gender: gender("gender").notNull(),
    allowsPhotosByDefault: boolean("allows_photos_by_default")
        .default(false)
        .notNull(),
    acceptsEventRules: boolean("accepts_event_rules").notNull(),
    imageUrl: text("image_url"),
    bioDescription: text("bio_description"),
    githubUrl: varchar("github_url", { length: 256 }),
    linkedinUrl: varchar("linkedin_url", { length: 256 }),
    receiveMailCommunication: boolean("receive_mail_communication").notNull(),
    isOnboarded: boolean("is_onboarded").default(false).notNull(),
    ...timestamps,
    customAllergies: text("custom_allergies").array().default([]).notNull(),
    allergiesConfirmedAt: timestamp("allergies_confirmed_at"),
});
export const userCalendarToken = pgTable("calendar_token", {
    userId: text("user_id")
        .primaryKey()
        .references(() => user.id, {
            onDelete: "cascade",
        }),
    token: varchar("token", { length: 64 }).notNull().unique(),
    ...timestamps,
});

export const allergy = pgTable("allergy", {
    slug: varchar("slug", { length: 64 }).primaryKey(),
    label: varchar("label", { length: 128 }).notNull(),
    description: text("description"),
    curated: boolean("curated").default(false).notNull(),
});
export const userAllergy = pgTable(
    "user_setting_allergy",
    {
        userId: text("user_id")
            .notNull()
            .references(() => userSettings.userId, {
                onDelete: "cascade",
            }),
        allergySlug: varchar("allergy_slug", { length: 64 })
            .notNull()
            .references(() => allergy.slug, {
                onDelete: "cascade",
            }),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.allergySlug],
        }),
    ],
);

export const userSettingsRelations = defineRelationsPart(
    { userSettings, allergy, userAllergy },
    (r) => ({
        userSettings: {
            allergies: r.many.userAllergy({
                from: r.userSettings.userId,
                to: r.userAllergy.userId,
            }),
        },
        allergy: {
            userSettings: r.many.userAllergy({
                from: r.allergy.slug,
                to: r.userAllergy.allergySlug,
            }),
        },
        userAllergy: {
            userSettings: r.one.userSettings({
                from: r.userAllergy.userId,
                to: r.userSettings.userId,
                optional: false,
            }),
            allergy: r.one.allergy({
                from: r.userAllergy.allergySlug,
                to: r.allergy.slug,
                optional: false,
            }),
        },
    }),
);
