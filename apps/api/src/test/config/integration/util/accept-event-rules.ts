import { schema } from "@leonardo/db";
import type { TestUtilContext } from ".";

export const createAcceptEventRules =
    (ctx: TestUtilContext) => async (userId: string) => {
        await ctx.db
            .insert(schema.userSettings)
            .values({
                userId,
                gender: "other",
                allowsPhotosByDefault: true,
                acceptsEventRules: true,
                receiveMailCommunication: true,
                isOnboarded: false,
            })
            .onConflictDoUpdate({
                target: schema.userSettings.userId,
                set: { acceptsEventRules: true },
            });
    };
