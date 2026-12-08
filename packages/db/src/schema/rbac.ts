import {
    integer,
    pgTableCreator,
    primaryKey,
    serial,
    text,
    varchar,
} from "drizzle-orm/pg-core";
import { timestamps } from "../timestamps";
import { user } from "./auth";

const pgTable = pgTableCreator((name) => `rbac_${name}`);

export const role = pgTable("role", {
    id: serial("id").primaryKey(),
    name: varchar("name", { length: 64 }).notNull().unique(),
    description: varchar("description", { length: 256 }),
    position: integer("position").notNull().default(1000),
    ...timestamps,
    permissions: text("permissions").array(),
});

export const userRole = pgTable(
    "user_role",
    {
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        roleId: integer("role_id")
            .notNull()
            .references(() => role.id, {
                onDelete: "cascade",
            }),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.roleId],
        }),
    ],
);

export const userPermission = pgTable(
    "user_permission",
    {
        userId: text("user_id")
            .notNull()
            .references(() => user.id, {
                onDelete: "cascade",
            }),
        permission: varchar("permission", { length: 64 }).notNull(),
        scope: varchar("scope", { length: 128 }).notNull().default("*"),
        grantedBy: text("granted_by").references(() => user.id, {
            onDelete: "set null",
        }),
        ...timestamps,
    },
    (t) => [
        primaryKey({
            columns: [t.userId, t.permission, t.scope],
        }),
    ],
);
