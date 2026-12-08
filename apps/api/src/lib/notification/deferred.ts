import { randomUUID } from "node:crypto";
import { schema } from "@leonardo/db";
import { inArray } from "drizzle-orm";
import { uniq } from "es-toolkit";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { type SendNotificationOptions, sendNotification } from ".";
import { enqueuePushNotifications } from "./push";

export type DeferredNotifications = {
    add(options: SendNotificationOptions): void;
    flush(ctx: AppContext): Promise<void>;
};

function channels(options: SendNotificationOptions) {
    return {
        website: options.sendTo?.website ?? true,
        email: options.sendTo?.email ?? true,
        push: options.sendTo?.push ?? true,
    };
}

function toAbsoluteLink(link: string | undefined) {
    if (!link) return link;
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return link;
    return `${env.WEBSITE_URL}${link.startsWith("/") ? "" : "/"}${link}`;
}

async function flushInBatch(
    ctx: AppContext,
    queued: SendNotificationOptions[],
): Promise<void> {
    const entries = queued.map((options) => ({
        options,
        channels: channels(options),
        id: randomUUID(),
    }));

    const rows = entries
        .filter((entry) => entry.channels.website)
        .map((entry) => ({
            id: entry.id,
            userId: entry.options.userId,
            title: entry.options.title,
            description: entry.options.description,
            link: entry.options.link ?? null,
            isRead: false,
        }));

    if (rows.length > 0) {
        await ctx.db.insert(schema.notification).values(rows);
    }

    const mailed = entries.filter((entry) => entry.channels.email);

    if (mailed.length > 0) {
        const userIds = uniq(mailed.map((e) => e.options.userId));
        const users = await ctx.db
            .select({
                id: schema.user.id,
                email: schema.user.email,
            })
            .from(schema.user)
            .where(inArray(schema.user.id, userIds));

        const emailOf = new Map(users.map((user) => [user.id, user.email]));

        await ctx.email.sendEmailTemplates(
            mailed.flatMap((entry) => {
                const to = emailOf.get(entry.options.userId);
                if (!to) {
                    console.error(
                        `No email address for user ${entry.options.userId}; skipping "${entry.options.title}"`,
                    );
                    return [];
                }

                const template = entry.options.emailTemplate ?? {
                    name: "NotificationMail" as const,
                    props: {
                        title: entry.options.title,
                        description: entry.options.description,
                        link: toAbsoluteLink(entry.options.link),
                        logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                    },
                };

                return [
                    {
                        options: {
                            from: env.MAIL_FROM,
                            to,
                            subject: entry.options.title,
                            replyTo: entry.options.replyTo,
                        },
                        templateName: template.name,
                        templateProps: template.props,
                    },
                ];
            }),
        );
    }

    await enqueuePushNotifications(
        entries
            .filter((entry) => entry.channels.push)
            .map((entry) => ({
                userId: entry.options.userId,
                title: entry.options.title,
                body: entry.options.description,
                link: entry.options.link,
                notificationId: entry.channels.website ? entry.id : null,
            })),
        ctx,
    );
}

export function createDeferredNotifications(): DeferredNotifications {
    const pending: SendNotificationOptions[] = [];

    return {
        add(options) {
            pending.push(options);
        },
        async flush(ctx) {
            const queued = pending.splice(0, pending.length);
            if (queued.length === 0) return;

            try {
                await flushInBatch(ctx, queued);
                return;
            } catch (error) {
                console.error(
                    "Batched notification flush failed, falling back to one at a time:",
                    error,
                );
            }

            for (const options of queued) {
                try {
                    await sendNotification(options, ctx);
                } catch (error) {
                    console.error(
                        `Failed to send notification "${options.title}" to user ${options.userId}:`,
                        error,
                    );
                }
            }
        },
    };
}
