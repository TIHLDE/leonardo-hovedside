import { schema } from "@leonardo/db";
import { type SQL, getTableName, sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

const settings = sql.identifier(getTableName(schema.userSettings));
const settingsImage = sql.identifier(schema.userSettings.imageUrl.name);
const settingsUser = sql.identifier(schema.userSettings.userId.name);

export function userImage(user: {
    id: AnyPgColumn;
    image: AnyPgColumn;
}): SQL<string | null> {
    return sql<
        string | null
    >`coalesce((select nullif(avatar_settings.${settingsImage}, '') from ${settings} avatar_settings where avatar_settings.${settingsUser} = ${user.id}), ${user.image})`;
}

export const userImageExtra = {
    image: (user: { id: AnyPgColumn; image: AnyPgColumn }) => userImage(user),
};
