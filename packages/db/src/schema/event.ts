import { defineRelationsPart, sql } from "drizzle-orm";
import {
    boolean,
    check,
    doublePrecision,
    index,
    integer,
    pgEnum,
    pgTableCreator,
    primaryKey,
    smallint,
    text,
    timestamp,
    uuid,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";
import { group, institute } from "./org";

const pgTable = pgTableCreator((name) => `event_${name}`);

export const registrationStatusVariants = [
    "registered",

    "waitlisted",

    "cancelled",

    "attended",

    "no_show",

    "pending",
] as const;

export const registrationStatus = pgEnum(
    "event_registration_status",
    registrationStatusVariants,
);

export type RegistrationStatus = (typeof registrationStatusVariants)[number];

export const paymentStatus = pgEnum("event_payment_status", [
    "pending",
    "paid",
    "refunded",
    "failed",
]);

export type PaymentStatus = (typeof paymentStatus)["enumValues"][number];

export const paymentFlag = pgEnum("event_payment_flag", [
    "provider_unreachable",
    "paid_without_spot",
]);

export type PaymentFlag = (typeof paymentFlag)["enumValues"][number];

export const eventVisibilityVariants = [
    "public",

    "members",
] as const;

export const eventVisibility = pgEnum(
    "event_visibility",
    eventVisibilityVariants,
);

export type EventVisibility = (typeof eventVisibilityVariants)[number];

export const event = pgTable("event", {
    id: uuid("id").primaryKey().defaultRandom(),
    title: varchar("title", { length: 256 }).notNull(),
    slug: varchar("slug", { length: 256 }).notNull().unique(),
    description: text("description"),
    categorySlug: varchar("category_slug", { length: 64 })
        .references(() => eventCategory.slug)
        .notNull(),
    location: varchar("location", { length: 256 }),
    imageUrl: text("image_url"),
    capacity: integer("capacity"),
    allowWaitlist: boolean("allow_waitlist").default(true).notNull(),
    contactPersonId: text("contact_person_id").references(() => user.id, {
        onDelete: "set null",
    }),
    createdByUserId: text("created_by_user_id").references(() => user.id, {
        onDelete: "set null",
    }),
    updateByUserId: text("update_by_user_id").references(() => user.id, {
        onDelete: "set null",
    }),
    start: timestamp("start").notNull(),
    end: timestamp("end").notNull(),
    registrationStart: timestamp("registration_start"),
    registrationEnd: timestamp("registration_end"),
    cancellationDeadline: timestamp("cancellation_deadline"),
    isRegistrationClosed: boolean("is_registration_closed")
        .default(false)
        .notNull(),
    isPaidEvent: boolean("is_paid_event").default(false).notNull(),
    requiresSigningUp: boolean("requires_signing_up").default(false).notNull(),
    priceMinor: integer("price"),
    reactionsAllowed: boolean("reactions_allowed").default(true).notNull(),
    organizerGroupSlug: varchar("organizer_group_slug", {
        length: 128,
    }).references(() => group.slug, {
        onDelete: "set null",
    }),
    enforcesPreviousStrikes: boolean("enforces_previous_strikes").notNull(),
    ...timestamps,
    imageAlt: varchar("image_alt", { length: 255 }),
    onlyAllowPrioritized: boolean("only_allow_prioritized")
        .default(false)
        .notNull(),
    visibility: eventVisibility("visibility").default("public").notNull(),
    canCauseStrikes: boolean("can_cause_strikes").default(false).notNull(),
    noShowProcessedAt: timestamp("no_show_processed_at"),
    locationLat: doublePrecision("location_lat"),
    locationLng: doublePrecision("location_lng"),
    restrictedToInstituteId: integer("restricted_to_institute_id").references(
        () => institute.id,
        {
            onDelete: "set null",
        },
    ),
    registrationReminderSentAt: timestamp("registration_reminder_sent_at"),
    paymentReviewNotifiedAt: timestamp("payment_review_notified_at"),
    openToAlumni: boolean("open_to_alumni").default(false).notNull(),
    contactInfo: varchar("contact_info", { length: 255 }),
});
export const eventRegistration = pgTable(
    "registration",
    {
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        status: registrationStatus("status").notNull().default("registered"),
        waitlistPosition: integer("waitlist_position"),
        attendedAt: timestamp("attended_at"),
        ...timestamps,
        allowPhoto: boolean("allow_photo").default(true).notNull(),
        evaluationReminderSentAt: timestamp("evaluation_reminder_sent_at"),
        promotedFromWaitlistAt: timestamp("promoted_from_waitlist_at"),
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.eventId],
        }),
        index("registration_event_id_status_idx").on(t.eventId, t.status),
        index("registration_pending_idx")
            .on(t.eventId)
            .where(sql`${t.status} = 'pending'`),
    ],
);
export const eventStrike = pgTable(
    "strike",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        count: integer("count").notNull(),
        reason: varchar("reason", { length: 256 }),
        ...timestamps,
    },
    (table) => [index("strike_user_id_idx").on(table.userId)],
);
export const eventPayment = pgTable(
    "payment",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        amountMinor: integer("amount_minor").notNull(),
        currency: varchar("currency", { length: 3 }).default("NOK").notNull(),
        provider: varchar("provider", { length: 64 }),
        providerPaymentId: text("provider_payment_id"),
        status: paymentStatus("status").notNull().default("pending"),
        receivedPaymentAt: timestamp("received_payment_at"),
        ...timestamps,
        expiresAt: timestamp("expires_at"),
        deadlineExtendedAt: timestamp("deadline_extended_at"),
        flag: paymentFlag("flag"),
        flaggedAt: timestamp("flagged_at"),
    },
    (t) => [index("payment_event_id_user_id_idx").on(t.eventId, t.userId)],
);
export const eventFeedback = pgTable("feedback", {
    id: uuid("id").primaryKey().defaultRandom(),
    eventId: uuid("event_id")
        .notNull()
        .references(() => event.id, {
            onDelete: "cascade",
        }),
    userId: text("user_id").references(() => user.id, {
        onDelete: "set null",
    }),
    rating: integer("rating"),
    comment: text("comment"),
    ...timestamps,
});
export const eventCategory = pgTable("category", {
    slug: varchar("slug", { length: 64 }).primaryKey(),
    label: varchar("label", { length: 128 }).notNull(),
});
export const eventReaction = pgTable(
    "reaction",
    {
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        emoji: varchar("emoji", { length: 32 }).notNull(),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.eventId],
        }),
        index("reaction_event_id_idx").on(t.eventId),
    ],
);
export const eventPriorityPool = pgTable(
    "priority_pool",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        ...timestamps,
        groupSlug: varchar("group_slug", { length: 128 }).references(
            () => group.slug,
            {
                onDelete: "cascade",
            },
        ),
        classYear: smallint("class_year"),
    },
    (t) => [
        check(
            "priority_pool_not_empty",
            sql`${t.groupSlug} is not null or ${t.classYear} is not null`,
        ),
        check(
            "priority_pool_class_year_range",
            sql`${t.classYear} is null or ${t.classYear} between 1 and 5`,
        ),
        index("priority_pool_event_id_idx").on(t.eventId),
    ],
);
export const eventPriorityPoolGroup = pgTable(
    "priority_pool_group",
    {
        priorityPoolId: uuid("priority_pool_id")
            .notNull()
            .references(() => eventPriorityPool.id, {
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
            columns: [t.priorityPoolId, t.groupSlug],
        }),
    ],
);
export const eventPriorityUser = pgTable(
    "priority_user",
    {
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.eventId, t.userId],
        }),
    ],
);
export const eventFavorite = pgTable(
    "favorite",
    {
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        createdAt: timestamp("created_at").defaultNow().notNull(),
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.eventId],
        }),
    ],
);
export const eventMessage = pgTable(
    "message",
    {
        id: uuid("id").primaryKey().defaultRandom(),
        eventId: uuid("event_id")
            .notNull()
            .references(() => event.id, {
                onDelete: "cascade",
            }),
        sentById: text("sent_by_id").references(() => user.id, {
            onDelete: "set null",
        }),
        title: varchar("title", { length: 80 }).notNull(),
        body: text("body").notNull(),
        recipientCount: integer("recipient_count").notNull(),
        ...timestamps,
    },
    (t) => [index("message_event_id_idx").on(t.eventId)],
);
export const vippsWebhook = pgTable("vipps_webhook", {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    url: text("url").notNull(),
    ...timestamps,
});

export const eventRelations = defineRelationsPart(
    {
        event,
        eventRegistration,
        eventStrike,
        eventPayment,
        eventFeedback,
        eventCategory,
        eventReaction,
        eventPriorityPool,
        eventPriorityPoolGroup,
        eventPriorityUser,
        eventFavorite,
        eventMessage,
        group,
        institute,
        user,
    },
    (r) => ({
        event: {
            category: r.one.eventCategory({
                from: r.event.categorySlug,
                to: r.eventCategory.slug,
                optional: false,
            }),
            organizer: r.one.group({
                from: r.event.organizerGroupSlug,
                to: r.group.slug,
            }),
            restrictedToInstitute: r.one.institute({
                from: r.event.restrictedToInstituteId,
                to: r.institute.id,
            }),
            contactPerson: r.one.user({
                from: r.event.contactPersonId,
                to: r.user.id,
            }),
            reactions: r.many.eventReaction({
                from: r.event.id,
                to: r.eventReaction.eventId,
            }),
            pools: r.many.eventPriorityPool({
                from: r.event.id,
                to: r.eventPriorityPool.eventId,
            }),
            priorityUsers: r.many.eventPriorityUser({
                from: r.event.id,
                to: r.eventPriorityUser.eventId,
            }),
            favorites: r.many.eventFavorite({
                from: r.event.id,
                to: r.eventFavorite.eventId,
            }),
            registrations: r.many.eventRegistration({
                from: r.event.id,
                to: r.eventRegistration.eventId,
            }),
        },
        eventRegistration: {
            event: r.one.event({
                from: r.eventRegistration.eventId,
                to: r.event.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.eventRegistration.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        eventStrike: {
            event: r.one.event({
                from: r.eventStrike.eventId,
                to: r.event.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.eventStrike.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        eventPayment: {
            event: r.one.event({
                from: r.eventPayment.eventId,
                to: r.event.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.eventPayment.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        eventFeedback: {
            event: r.one.event({
                from: r.eventFeedback.eventId,
                to: r.event.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.eventFeedback.userId,
                to: r.user.id,
            }),
        },
        eventCategory: {
            events: r.many.event({
                from: r.eventCategory.slug,
                to: r.event.categorySlug,
            }),
        },
        eventReaction: {
            user: r.one.user({
                from: r.eventReaction.userId,
                to: r.user.id,
                optional: false,
            }),
            event: r.one.event({
                from: r.eventReaction.eventId,
                to: r.event.id,
                optional: false,
            }),
        },
        eventPriorityPool: {
            event: r.one.event({
                from: r.eventPriorityPool.eventId,
                to: r.event.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.eventPriorityPool.groupSlug,
                to: r.group.slug,
            }),
        },
        eventPriorityPoolGroup: {
            priorityPool: r.one.eventPriorityPool({
                from: r.eventPriorityPoolGroup.priorityPoolId,
                to: r.eventPriorityPool.id,
                optional: false,
            }),
            group: r.one.group({
                from: r.eventPriorityPoolGroup.groupSlug,
                to: r.group.slug,
                optional: false,
            }),
        },
        eventPriorityUser: {
            event: r.one.event({
                from: r.eventPriorityUser.eventId,
                to: r.event.id,
                optional: false,
            }),
            user: r.one.user({
                from: r.eventPriorityUser.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        eventFavorite: {
            user: r.one.user({
                from: r.eventFavorite.userId,
                to: r.user.id,
                optional: false,
            }),
            event: r.one.event({
                from: r.eventFavorite.eventId,
                to: r.event.id,
                optional: false,
            }),
        },
        eventMessage: {
            event: r.one.event({
                from: r.eventMessage.eventId,
                to: r.event.id,
                optional: false,
            }),
            sentBy: r.one.user({
                from: r.eventMessage.sentById,
                to: r.user.id,
            }),
        },
    }),
);
