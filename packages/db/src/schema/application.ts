import { defineRelationsPart } from "drizzle-orm";
import {
    index,
    integer,
    numeric,
    pgEnum,
    pgTable,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";
import { group } from "./org";

export const applicationTypeVariants = [
    "expense",
    "support",
    "sports_support",
    "board_case",
    "company_contact",
] as const;

export const applicationType = pgEnum(
    "application_type",
    applicationTypeVariants,
);

export type ApplicationType = (typeof applicationType)["enumValues"][number];

export const applicationStatusVariants = [
    "new",
    "in_progress",
    "approved",
    "rejected",
] as const;

export const applicationStatus = pgEnum(
    "application_status",
    applicationStatusVariants,
);

export type ApplicationStatus =
    (typeof applicationStatus)["enumValues"][number];

export const applicationBudgetTypeVariants = [
    "social_budget",
    "group_budget",
    "approved_board_application",
    "approved_sports_application",
] as const;

export const applicationBudgetType = pgEnum(
    "application_budget_type",
    applicationBudgetTypeVariants,
);

export type ApplicationBudgetType =
    (typeof applicationBudgetType)["enumValues"][number];

export const applicationCaseTypeVariants = [
    "discussion",
    "decision",
    "orientation",
] as const;

export const applicationCaseType = pgEnum(
    "application_case_type",
    applicationCaseTypeVariants,
);

export type ApplicationCaseType =
    (typeof applicationCaseType)["enumValues"][number];

export const applicationAttachmentKindVariants = [
    "receipt",
    "budget",
    "attachment",
] as const;

export const applicationAttachmentKind = pgEnum(
    "application_attachment_kind",
    applicationAttachmentKindVariants,
);

export type ApplicationAttachmentKind =
    (typeof applicationAttachmentKind)["enumValues"][number];

export const application = pgTable(
    "application",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        type: applicationType("type").notNull(),
        status: applicationStatus("status").notNull().default("new"),
        submittedById: text("submitted_by_id").references(() => user.id, {
            onDelete: "set null",
        }),
        contactName: text("contact_name").notNull(),
        contactEmail: text("contact_email").notNull(),
        signature: text("signature").notNull(),
        pdfAssetKey: text("pdf_asset_key"),
        internalComment: text("internal_comment"),
        handledById: text("handled_by_id").references(() => user.id, {
            onDelete: "set null",
        }),
        handledAt: timestamp("handled_at"),
        ...timestamps,
    },
    (table) => [
        index().on(table.submittedById, table.createdAt),
        index().on(table.type, table.status, table.createdAt),
    ],
);

export const applicationExpense = pgTable("application_expense", {
    applicationId: uuid("application_id")
        .primaryKey()
        .references(() => application.id, {
            onDelete: "cascade",
        }),
    ccEmail: text("cc_email"),
    amountNok: numeric("amount_nok", {
        precision: 12,
        scale: 2,
        mode: "number",
    }).notNull(),
    expenseDate: varchar("expense_date", { length: 10 }).notNull(),
    groupSlug: varchar("group_slug", { length: 128 })
        .notNull()
        .references(() => group.slug, {
            onDelete: "restrict",
        }),
    budgetType: applicationBudgetType("budget_type").notNull(),
    description: text("description").notNull(),
    accountNumber: varchar("account_number", { length: 13 }).notNull(),
});

export const applicationSupport = pgTable("application_support", {
    applicationId: uuid("application_id")
        .primaryKey()
        .references(() => application.id, {
            onDelete: "cascade",
        }),
    groupSlug: varchar("group_slug", { length: 128 })
        .notNull()
        .references(() => group.slug, {
            onDelete: "restrict",
        }),
    purpose: text("purpose").notNull(),
    eventDescription: text("event_description").notNull(),
    justification: text("justification").notNull(),
    totalAmountNok: integer("total_amount_nok").notNull(),
    budgetLink: text("budget_link"),
    summary: text("summary"),
});

export const applicationBoardCase = pgTable("application_board_case", {
    applicationId: uuid("application_id")
        .primaryKey()
        .references(() => application.id, {
            onDelete: "cascade",
        }),
    caseName: text("case_name").notNull(),
    caseType: applicationCaseType("case_type").notNull(),
    background: text("background").notNull(),
    assessment: text("assessment").notNull(),
    recommendation: text("recommendation"),
});

export const applicationCompanyContact = pgTable(
    "application_company_contact",
    {
        applicationId: uuid("application_id")
            .primaryKey()
            .references(() => application.id, {
                onDelete: "cascade",
            }),
        company: text("company").notNull(),
        eventTypes: text("event_types").array().notNull(),
        semesters: text("semesters").array().notNull(),
        comment: text("comment"),
    },
);

export const applicationAttachment = pgTable(
    "application_attachment",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        applicationId: uuid("application_id")
            .notNull()
            .references(() => application.id, {
                onDelete: "cascade",
            }),
        assetKey: text("asset_key").notNull(),
        kind: applicationAttachmentKind("kind").notNull(),
        sortOrder: integer("sort_order").notNull().default(0),
        ...timestamps,
    },
    (table) => [index().on(table.applicationId)],
);
export type Application = typeof application.$inferSelect;
export type NewApplication = typeof application.$inferInsert;
export type ApplicationExpense = typeof applicationExpense.$inferSelect;
export type ApplicationSupport = typeof applicationSupport.$inferSelect;
export type ApplicationBoardCase = typeof applicationBoardCase.$inferSelect;
export type ApplicationCompanyContact =
    typeof applicationCompanyContact.$inferSelect;
export type ApplicationAttachment = typeof applicationAttachment.$inferSelect;

export const applicationRelations = defineRelationsPart(
    {
        application,
        applicationExpense,
        applicationSupport,
        applicationBoardCase,
        applicationCompanyContact,
        applicationAttachment,
        user,
        group,
    },
    (r) => ({
        application: {
            submittedBy: r.one.user({
                from: r.application.submittedById,
                to: r.user.id,
                alias: "applicationSubmitter",
            }),
            handledBy: r.one.user({
                from: r.application.handledById,
                to: r.user.id,
                alias: "applicationHandler",
            }),
            expense: r.one.applicationExpense({
                from: r.application.id,
                to: r.applicationExpense.applicationId,
            }),
            support: r.one.applicationSupport({
                from: r.application.id,
                to: r.applicationSupport.applicationId,
            }),
            boardCase: r.one.applicationBoardCase({
                from: r.application.id,
                to: r.applicationBoardCase.applicationId,
            }),
            companyContact: r.one.applicationCompanyContact({
                from: r.application.id,
                to: r.applicationCompanyContact.applicationId,
            }),
            attachments: r.many.applicationAttachment({
                from: r.application.id,
                to: r.applicationAttachment.applicationId,
            }),
        },
        applicationExpense: {
            application: r.one.application({
                from: r.applicationExpense.applicationId,
                to: r.application.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.applicationExpense.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        applicationSupport: {
            application: r.one.application({
                from: r.applicationSupport.applicationId,
                to: r.application.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.applicationSupport.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        applicationBoardCase: {
            application: r.one.application({
                from: r.applicationBoardCase.applicationId,
                to: r.application.id,
                optional: false,
            }),
        },
        applicationCompanyContact: {
            application: r.one.application({
                from: r.applicationCompanyContact.applicationId,
                to: r.application.id,
                optional: false,
            }),
        },
        applicationAttachment: {
            application: r.one.application({
                from: r.applicationAttachment.applicationId,
                to: r.application.id,
                optional: false,
            }),
        },
    }),
);
