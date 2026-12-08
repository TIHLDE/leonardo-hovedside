import { genderVariants, userAllergy, userSettings } from "@leonardo/db/schema";
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { claimPrivateAssetUrls } from "../asset";
import { releaseReplacedAssetUrls } from "../asset/release";
import type { AppContext } from "../ctx";

export const UserAllergySchema = z.object({
    slug: z.string(),
    label: z.string(),
    description: z.string().optional(),
});

const clearableUrl = z
    .union([z.url({ message: "Must be a valid URL" }), z.literal("")])
    .optional();

export const UserSettingsSchema = z.object({
    gender: z.enum(genderVariants),
    allowsPhotosByDefault: z.boolean(),
    acceptsEventRules: z.boolean(),
    imageUrl: clearableUrl,
    bioDescription: z.string().optional(),
    githubUrl: clearableUrl,
    linkedinUrl: clearableUrl,
    receiveMailCommunication: z.boolean(),
    allergies: z.array(z.string()).default([]),
    customAllergies: z
        .array(z.string().trim().min(1).max(64))
        .max(15)
        .default([]),
});

function emptyToNull<T extends string>(value: T | undefined) {
    return value === undefined ? undefined : value === "" ? null : value;
}

export function normalizeCustomAllergies(values: string[]): string[] {
    const seen = new Map<string, string>();

    for (const value of values) {
        const cleaned = value.trim().replace(/\s+/g, " ");
        if (!cleaned) continue;

        const key = cleaned.toLowerCase();
        if (!seen.has(key)) {
            seen.set(key, cleaned.slice(0, 64));
        }
    }

    return [...seen.values()].slice(0, 15);
}

export const UpdateUserSettingsSchema = UserSettingsSchema.partial().extend({
    allergies: z.array(z.string()).optional(),
    customAllergies: z
        .array(z.string().trim().min(1).max(64))
        .max(15)
        .optional(),
});

export type UserAllergy = z.infer<typeof UserAllergySchema>;
export type UserSettings = z.infer<typeof UserSettingsSchema>;
export type UpdateUserSettings = z.infer<typeof UpdateUserSettingsSchema>;

export type StoredUserSettings = UserSettings & {
    allergiesConfirmedAt: string | null;
};

const IMPLICIT_SETTINGS_DEFAULTS = {
    gender: "other",
    allowsPhotosByDefault: true,
    acceptsEventRules: false,
    receiveMailCommunication: true,
    isOnboarded: false,
} as const;

export async function hasAcceptedEventRules(
    userId: string,
    ctx: AppContext,
): Promise<boolean> {
    const settings = await ctx.db.query.userSettings.findFirst({
        where: { userId },
        columns: { acceptsEventRules: true },
    });

    return settings?.acceptsEventRules ?? false;
}

export async function getUserSettings(
    userId: string,
    ctx: AppContext,
): Promise<StoredUserSettings | null> {
    const { db } = ctx;

    const settingsWithAllergies = await db.query.userSettings.findFirst({
        where: { userId },
        with: {
            allergies: {
                columns: {
                    allergySlug: true,
                },
            },
        },
    });

    if (!settingsWithAllergies) {
        return null;
    }

    return {
        acceptsEventRules: settingsWithAllergies.acceptsEventRules,
        allowsPhotosByDefault: settingsWithAllergies.allowsPhotosByDefault,
        bioDescription: settingsWithAllergies.bioDescription ?? undefined,
        gender: settingsWithAllergies.gender,
        githubUrl: settingsWithAllergies.githubUrl ?? undefined,
        imageUrl: settingsWithAllergies.imageUrl ?? undefined,
        linkedinUrl: settingsWithAllergies.linkedinUrl ?? undefined,
        receiveMailCommunication:
            settingsWithAllergies.receiveMailCommunication,
        allergies: settingsWithAllergies.allergies.map((ua) => ua.allergySlug),
        customAllergies: settingsWithAllergies.customAllergies,
        allergiesConfirmedAt:
            settingsWithAllergies.allergiesConfirmedAt?.toISOString() ?? null,
    };
}

export async function createUserSettings(
    userId: string,
    settings: UserSettings,
    ctx: AppContext,
): Promise<StoredUserSettings> {
    const { db } = ctx;

    const existing = await db.query.userSettings.findFirst({
        where: { userId },
        columns: { imageUrl: true },
    });
    await claimPrivateAssetUrls(
        ctx.bucket,
        userId,
        [settings.imageUrl],
        [existing?.imageUrl],
    );

    const confirmedAt = new Date();
    const customAllergies = normalizeCustomAllergies(settings.customAllergies);

    return await db.transaction(async (tx) => {
        const values = {
            gender: settings.gender,
            allowsPhotosByDefault: settings.allowsPhotosByDefault,
            acceptsEventRules: settings.acceptsEventRules,
            imageUrl: emptyToNull(settings.imageUrl) ?? null,
            bioDescription: emptyToNull(settings.bioDescription) ?? null,
            githubUrl: emptyToNull(settings.githubUrl) ?? null,
            linkedinUrl: emptyToNull(settings.linkedinUrl) ?? null,
            receiveMailCommunication: settings.receiveMailCommunication,
            customAllergies,
            allergiesConfirmedAt: confirmedAt,
            isOnboarded: true,
        };

        await tx
            .insert(userSettings)
            .values({ ...values, userId })
            .onConflictDoUpdate({ target: userSettings.userId, set: values });

        if (settings.allergies.length > 0) {
            await tx.insert(userAllergy).values(
                settings.allergies.map((slug) => ({
                    userId,
                    allergySlug: slug,
                })),
            );
        }

        return {
            ...settings,
            allergies: settings.allergies,
            customAllergies,
            allergiesConfirmedAt: confirmedAt.toISOString(),
        };
    });
}

export async function updateUserSettings(
    userId: string,
    updates: UpdateUserSettings,
    ctx: AppContext,
): Promise<StoredUserSettings> {
    const { db } = ctx;

    const previous = await db.query.userSettings.findFirst({
        where: { userId },
        columns: { imageUrl: true },
    });

    await claimPrivateAssetUrls(
        ctx.bucket,
        userId,
        [updates.imageUrl],
        [previous?.imageUrl],
    );

    const result = await db.transaction(async (tx) => {
        const { allergies, customAllergies, ...settingsUpdates } = updates;

        const answeredAllergies =
            allergies !== undefined || customAllergies !== undefined;
        const confirmedAt = answeredAllergies ? new Date() : undefined;

        if (
            Object.keys(settingsUpdates).length > 0 ||
            customAllergies !== undefined ||
            confirmedAt !== undefined
        ) {
            const values = {
                ...settingsUpdates,
                imageUrl: emptyToNull(settingsUpdates.imageUrl),
                bioDescription: emptyToNull(settingsUpdates.bioDescription),
                githubUrl: emptyToNull(settingsUpdates.githubUrl),
                linkedinUrl: emptyToNull(settingsUpdates.linkedinUrl),
                ...(customAllergies !== undefined && {
                    customAllergies: normalizeCustomAllergies(customAllergies),
                }),
                ...(confirmedAt !== undefined && {
                    allergiesConfirmedAt: confirmedAt,
                }),
            };

            await tx
                .insert(userSettings)
                .values({
                    ...IMPLICIT_SETTINGS_DEFAULTS,
                    ...values,
                    userId,
                })
                .onConflictDoUpdate({
                    target: userSettings.userId,
                    set: values,
                });
        }

        if (allergies !== undefined) {
            await ensureUserSettingsRow(userId, { ...ctx, db: tx });
            await setUserAllergies(userId, allergies, { ...ctx, db: tx });
        }

        const updated = await tx.query.userSettings.findFirst({
            where: { userId },
            with: {
                allergies: {
                    columns: {
                        allergySlug: true,
                    },
                },
            },
        });

        if (!updated) {
            throw new HTTPException(404, {
                message: "User settings not found",
            });
        }

        return {
            acceptsEventRules: updated.acceptsEventRules,
            allowsPhotosByDefault: updated.allowsPhotosByDefault,
            bioDescription: updated.bioDescription ?? undefined,
            gender: updated.gender,
            githubUrl: updated.githubUrl ?? undefined,
            imageUrl: updated.imageUrl ?? undefined,
            linkedinUrl: updated.linkedinUrl ?? undefined,
            receiveMailCommunication: updated.receiveMailCommunication,
            allergies: updated.allergies.map((ua) => ua.allergySlug),
            customAllergies: updated.customAllergies,
            allergiesConfirmedAt:
                updated.allergiesConfirmedAt?.toISOString() ?? null,
        };
    });

    await releaseReplacedAssetUrls(ctx, [
        [previous?.imageUrl ?? null, updates.imageUrl],
    ]);

    return result;
}

export async function ensureUserSettingsRow(
    userId: string,
    ctx: AppContext,
): Promise<void> {
    await ctx.db
        .insert(userSettings)
        .values({ ...IMPLICIT_SETTINGS_DEFAULTS, userId })
        .onConflictDoNothing({ target: userSettings.userId });
}

export async function setUserAllergies(
    userId: string,
    allergySlugs: string[],
    ctx: AppContext,
): Promise<void> {
    const { db } = ctx;

    await db.delete(userAllergy).where(eq(userAllergy.userId, userId));

    if (allergySlugs.length > 0) {
        await db.insert(userAllergy).values(
            allergySlugs.map((slug) => ({
                userId,
                allergySlug: slug,
            })),
        );
    }
}
