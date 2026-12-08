import { schema } from "@leonardo/db";
import type {
    EmailTemplateName,
    EmailTemplateOptions,
} from "@leonardo/email/templates";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { enqueuePushNotification } from "./push";

function toAbsoluteLink(link: string | undefined) {
    if (!link) return link;
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) return link;
    return `${env.WEBSITE_URL}${link.startsWith("/") ? "" : "/"}${link}`;
}

type EmailTemplateOverride = {
    [TName in EmailTemplateName]: {
        name: TName;
        props: EmailTemplateOptions<TName>;
    };
}[EmailTemplateName];

export type SendNotificationOptions = {
    userId: string;
    title: string;
    description: string;
    link?: string;
    sendTo?: {
        website?: boolean;
        email?: boolean;
        push?: boolean;
    };
    emailTemplate?: EmailTemplateOverride;
    replyTo?: string;
};

export async function sendNotification(
    options: SendNotificationOptions,
    ctx: AppContext,
) {
    const {
        userId,
        title,
        description,
        link,
        sendTo = { website: true, email: true, push: true },
        emailTemplate,
        replyTo,
    } = options;

    const shouldSendToWebsite = sendTo.website ?? true;
    const shouldSendToEmail = sendTo.email ?? true;
    const shouldSendToPush = sendTo.push ?? true;

    if (shouldSendToEmail && !emailTemplate && (!title || !description)) {
        throw new Error(
            "Either emailTemplate or both title and description must be provided for email notifications",
        );
    }

    let notificationRecord = null;

    if (shouldSendToWebsite) {
        const [notification] = await ctx.db
            .insert(schema.notification)
            .values({
                userId,
                title,
                description,
                link: link ?? null,
                isRead: false,
            })
            .returning();

        notificationRecord = {
            id: notification?.id,
            userId,
            title,
            description,
            link,
            isRead: false,
            createdAt: new Date(),
            updatedAt: new Date(),
        };
    }

    if (shouldSendToEmail) {
        const user = await ctx.db.query.user.findFirst({
            where: { id: userId },
        });

        if (!user) {
            throw new Error(`User not found: ${userId}`);
        }

        let template: EmailTemplateOverride | undefined = emailTemplate;
        template ??= {
            name: "NotificationMail",
            props: {
                title,
                description,
                link: toAbsoluteLink(link),
                logoUrl: `${env.WEBSITE_URL}/logo512.png`,
            },
        };

        await ctx.email.sendEmailTemplate(
            {
                from: env.MAIL_FROM,
                to: user.email,
                subject: title,
                replyTo,
            },
            template.name,
            template.props,
        );
    }

    if (shouldSendToPush) {
        await enqueuePushNotification(
            {
                userId,
                title,
                body: description,
                link,
                notificationId: notificationRecord?.id ?? null,
            },
            ctx,
        );
    }

    return notificationRecord;
}
