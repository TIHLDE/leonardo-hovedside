import { defineRelationsPart } from "drizzle-orm";
import {
    boolean,
    index,
    integer,
    numeric,
    pgTableCreator,
    primaryKey,
    serial,
    text,
    timestamp,
    uniqueIndex,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { pgEnum } from "drizzle-orm/pg-core";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

const pgTable = pgTableCreator((name) => `org_${name}`);

export const institute = pgTable("institute", {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    shortName: varchar("short_name", { length: 16 }).notNull(),
    name: varchar("name", { length: 160 }).notNull(),
    ...timestamps,
});

export const studyProgramType = pgEnum("org_study_program_type", [
    "bachelor",
    "master",
    "integrated",
]);

export type StudyProgramType = (typeof studyProgramType)["enumValues"][number];

export const studyProgram = pgTable("study_program", {
    id: serial("id").primaryKey(),
    slug: varchar("slug", { length: 64 }).notNull().unique(),
    feideCode: varchar("feide_code", { length: 32 }).notNull().unique(),
    displayName: varchar("display_name", { length: 128 }).notNull(),
    type: studyProgramType("type").notNull(),
    ...timestamps,
});

export const campus = pgEnum("org_campus", ["trondheim", "gjovik", "alesund"]);

export type Campus = (typeof campus)["enumValues"][number];

export const studyYearSource = pgEnum("org_study_year_source", [
    "feide",
    "derived",
    "manual",
    "migrated",
]);

export type StudyYearSource = (typeof studyYearSource)["enumValues"][number];

export const studyProgramMembership = pgTable(
    "study_program_membership",
    {
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        studyProgramId: serial("study_program_id")
            .notNull()
            .references(() => studyProgram.id, {
                onDelete: "cascade",
            }),
        startYear: integer("start_year"),
        ...timestamps,
        confirmedCampus: campus("confirmed_campus"),
        startYearSource: studyYearSource("start_year_source"),
        feideActive: boolean("feide_active"),
        feideCheckedAt: timestamp("feide_checked_at"),
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.studyProgramId],
        }),
    ],
);
export const groupType = pgEnum("org_group_type", [
    "studyyear",
    "interestgroup",
    "committee",
    "study",
    "private",
    "board",
    "subgroup",
    "association",
]);

export type GroupType = (typeof groupType)["enumValues"][number];

export const group = pgTable("group", {
    imageUrl: varchar("image_url", { length: 600 }),
    name: varchar("name", { length: 128 }).notNull(),
    slug: varchar("slug", { length: 128 }).notNull().primaryKey(),
    description: text("description"),
    contactEmail: varchar("contact_email", { length: 200 }),
    type: varchar("type", { length: 50 }).notNull(),
    finesInfo: text("fine_info").notNull(),
    finesActivated: boolean("fines_activated").notNull(),
    finesAdminId: text("fines_admin_id").references(() => user.id),
    ...timestamps,
    instituteId: integer("institute_id").references(() => institute.id, {
        onDelete: "set null",
    }),
    logoUrl: varchar("logo_url", { length: 600 }),
    subtype: varchar("subtype", { length: 50 }),
    leaderPermissions: text("leader_permissions").array().notNull().default([]),
    memberPermissions: text("member_permissions").array().notNull().default([]),
    memberGlobalPermissions: text("member_global_permissions")
        .array()
        .notNull()
        .default([]),
    leaderTitle: varchar("leader_title", { length: 128 }),
    leaderGlobalPermissions: text("leader_global_permissions")
        .array()
        .notNull()
        .default([]),
    studyProgramId: integer("study_program_id").references(
        () => studyProgram.id,
        {
            onDelete: "set null",
        },
    ),
    archivedAt: timestamp("archived_at"),
});
export const groupMembershipRole = pgEnum("org_group_membership_role", [
    "member",
    "leader",
]);

export type GroupMembershipRole =
    (typeof groupMembershipRole)["enumValues"][number];

export const groupMembership = pgTable(
    "group_membership",
    {
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        groupSlug: varchar("group_slug", { length: 128 })
            .notNull()
            .references(() => group.slug, {
                onDelete: "cascade",
            }),
        role: groupMembershipRole("role").notNull().default("member"),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.groupSlug],
        }),
        index("group_membership_group_slug_idx").on(t.groupSlug),
    ],
);
export const groupJoinRequest = pgTable(
    "group_join_request",
    {
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        groupSlug: varchar("group_slug", { length: 128 })
            .notNull()
            .references(() => group.slug, {
                onDelete: "cascade",
            }),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.groupSlug],
        }),
        index("group_join_request_group_slug_idx").on(t.groupSlug),
    ],
);
export const groupMembershipHistory = pgTable(
    "group_membership_history",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        groupSlug: varchar("group_slug", { length: 128 })
            .notNull()
            .references(() => group.slug, {
                onDelete: "cascade",
            }),
        role: varchar("role", { length: 50 }).notNull().default("member"),
        startedAt: timestamp("started_at").notNull(),
        endedAt: timestamp("ended_at").notNull().defaultNow(),
        ...timestamps,
    },
    (t) => [
        index("group_membership_history_group_slug_idx").on(t.groupSlug),
        index("group_membership_history_user_id_idx").on(t.userId),
        uniqueIndex("group_membership_history_stint_idx").on(
            t.userId,
            t.groupSlug,
            t.endedAt,
        ),
    ],
);
export const groupPositionScope = pgEnum("org_group_position_scope", [
    "group",
    "global",
]);

export type GroupPositionScope =
    (typeof groupPositionScope)["enumValues"][number];

export const groupPosition = pgTable("group_position", {
    id: uuid("id").primaryKey().defaultRandom(),
    groupSlug: varchar("group_slug", { length: 128 })
        .notNull()
        .references(() => group.slug, {
            onDelete: "cascade",
        }),
    name: varchar("name", { length: 128 }).notNull(),
    description: text("description"),
    contactEmail: varchar("contact_email", { length: 320 }),
    sortOrder: integer("sort_order").notNull().default(0),
    permissions: text("permissions").array().notNull().default([]),
    scope: groupPositionScope("scope").notNull().default("group"),
    ...timestamps,
    globalPermissions: text("global_permissions").array().notNull().default([]),
});

export const groupPositionHolder = pgTable(
    "group_position_holder",
    {
        positionId: uuid("position_id")
            .notNull()
            .references(() => groupPosition.id, {
                onDelete: "cascade",
            }),
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        grantedBy: varchar("granted_by", { length: 255 }).references(
            () => user.id,
            {
                onDelete: "set null",
            },
        ),
        ...timestamps,
    },
    (table) => [
        primaryKey({
            columns: [table.positionId, table.userId],
        }),
    ],
);
export const fineStatus = pgEnum("org_fine_status", [
    "pending",
    "approved",
    "paid",
    "rejected",
]);

export type FineStatus = (typeof fineStatus)["enumValues"][number];

export const fine = pgTable(
    "fine",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        userId: varchar("user_id", { length: 255 })
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        groupSlug: varchar("group_slug", { length: 128 })
            .notNull()
            .references(() => group.slug, {
                onDelete: "cascade",
            }),
        reason: text("reason").notNull(),
        amount: integer("amount").notNull(),
        defense: text("defense"),
        status: fineStatus("status").notNull().default("pending"),
        createdByUserId: varchar("created_by_user_id", {
            length: 255,
        }).references(() => user.id, {
            onDelete: "set null",
        }),
        approvedByUserId: varchar("approved_by_user_id", {
            length: 255,
        }).references(() => user.id, {
            onDelete: "set null",
        }),
        approvedAt: timestamp("approved_at"),
        paidAt: timestamp("paid_at"),
        ...timestamps,
        image: varchar("image", { length: 600 }),
        lawId: uuid("law_id").references((): AnyPgColumn => groupLaw.id, {
            onDelete: "set null",
        }),
    },
    (t) => [index("fine_group_slug_user_id_idx").on(t.groupSlug, t.userId)],
);
export const groupLaw = pgTable("group_law", {
    id: uuid("id").primaryKey().defaultRandom(),
    groupSlug: varchar("group_slug", { length: 128 })
        .notNull()
        .references(() => group.slug, {
            onDelete: "cascade",
        }),
    paragraph: numeric("paragraph", { precision: 4, scale: 2 }).notNull(),
    title: varchar("title", { length: 100 }).notNull(),
    description: text("description").notNull().default(""),
    amount: integer("amount").notNull().default(1),
    ...timestamps,
});
export const orgRelations = defineRelationsPart(
    {
        studyProgramMembership,
        group,
        institute,
        groupMembership,
        groupJoinRequest,
        groupMembershipHistory,
        groupPosition,
        groupPositionHolder,
        fine,
        groupLaw,
        user,
        studyProgram,
    },
    (r) => ({
        studyProgramMembership: {
            user: r.one.user({
                from: r.studyProgramMembership.userId,
                to: r.user.id,
                optional: false,
            }),
            studyProgram: r.one.studyProgram({
                from: r.studyProgramMembership.studyProgramId,
                to: r.studyProgram.id,
                optional: false,
            }),
        },
        group: {
            institute: r.one.institute({
                from: r.group.instituteId,
                to: r.institute.id,
            }),
        },
        institute: {
            groups: r.many.group({
                from: r.institute.id,
                to: r.group.instituteId,
            }),
        },
        groupMembership: {
            user: r.one.user({
                from: r.groupMembership.userId,
                to: r.user.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.groupMembership.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        groupJoinRequest: {
            user: r.one.user({
                from: r.groupJoinRequest.userId,
                to: r.user.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.groupJoinRequest.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        groupMembershipHistory: {
            user: r.one.user({
                from: r.groupMembershipHistory.userId,
                to: r.user.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.groupMembershipHistory.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        groupPosition: {
            group: r.one.group({
                from: r.groupPosition.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
            holders: r.many.groupPositionHolder({
                from: r.groupPosition.id,
                to: r.groupPositionHolder.positionId,
            }),
        },
        groupPositionHolder: {
            position: r.one.groupPosition({
                from: r.groupPositionHolder.positionId,
                to: r.groupPosition.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.groupPositionHolder.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        fine: {
            user: r.one.user({
                from: r.fine.userId,
                to: r.user.id,
                alias: "fineUser",
                optional: false,
            }),
            createdByUser: r.one.user({
                from: r.fine.createdByUserId,
                to: r.user.id,
                alias: "fineCreatedByUser",
            }),
            law: r.one.groupLaw({
                from: r.fine.lawId,
                to: r.groupLaw.id,
            }),
        },
        groupLaw: {
            group: r.one.group({
                from: r.groupLaw.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
    }),
);
