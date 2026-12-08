import { applicationTypeLabels } from "~/lib/application/labels";
import { recipientsFor } from "~/lib/application/recipients";
import type { ApplicationWithDetails } from "~/lib/application/types";
import type { AppContext } from "~/lib/ctx";
import { env } from "~/lib/env";
import type { LoggerType } from "~/middleware/logger";
import { buildEmailDetails } from "./serialize";

const handlerLabels: Record<ApplicationWithDetails["type"], string> = {
    expense: "Økonomiansvarlig",
    support: "Økonomiansvarlig og styret",
    sports_support: "Styret",
    board_case: "Styret",
    company_contact: "Bedriftskontakt",
};

const headlines: Record<ApplicationWithDetails["type"], string> = {
    expense: "Nytt utlegg til godkjenning",
    support: "Ny søknad om støtte",
    sports_support: "Ny søknad om støtte til idrettslag",
    board_case: "Ny sak meldt inn til styret",
    company_contact: "Ny henvendelse fra bedrift",
};

const logoUrl = () => `${env.WEBSITE_URL}/logo512.png`;
const adminUrl = (application: ApplicationWithDetails) => {
    const page =
        application.type === "company_contact" ? "kontaktskjema" : "soknader";
    return `${env.WEBSITE_URL}/admin/${page}?id=${encodeURIComponent(application.id)}`;
};
const myApplicationsUrl = () => `${env.WEBSITE_URL}/soknader?tab=mine`;

export async function notifyApplicationSubmitted(
    ctx: AppContext,
    logger: LoggerType,
    application: ApplicationWithDetails,
): Promise<void> {
    const typeLabel = applicationTypeLabels[application.type];
    const details = buildEmailDetails(application);

    const to = recipientsFor(application.type);
    const cc = application.expense?.ccEmail ?? undefined;

    try {
        await ctx.email.sendEmailTemplate(
            {
                from: env.MAIL_FROM,
                to,
                cc,
                subject: headlines[application.type],
            },
            "ApplicationSubmittedEmail",
            {
                headline: headlines[application.type],
                typeLabel,
                submitterName: application.contactName,
                details,
                dashboardUrl: adminUrl(application),
                logoUrl: logoUrl(),
            },
        );
    } catch (error) {
        logger.error(
            { err: error, applicationId: application.id },
            "Failed to queue application notification email",
        );
    }

    try {
        await ctx.email.sendEmailTemplate(
            {
                from: env.MAIL_FROM,
                to: application.contactEmail,
                subject: `Kvittering: ${typeLabel}`,
            },
            "ApplicationReceiptEmail",
            {
                typeLabel,
                handlerLabel: handlerLabels[application.type],
                details,
                applicationsUrl: myApplicationsUrl(),
                logoUrl: logoUrl(),
            },
        );
    } catch (error) {
        logger.error(
            { err: error, applicationId: application.id },
            "Failed to queue application receipt email",
        );
    }
}

export async function notifyApplicationDecided(
    ctx: AppContext,
    logger: LoggerType,
    application: ApplicationWithDetails,
    options: { approved: boolean; statusLabel: string; message?: string },
): Promise<void> {
    const typeLabel = applicationTypeLabels[application.type];

    try {
        await ctx.email.sendEmailTemplate(
            {
                from: env.MAIL_FROM,
                to: application.contactEmail,
                subject: `${typeLabel} er ${options.statusLabel.toLowerCase()}`,
            },
            "ApplicationDecidedEmail",
            {
                typeLabel,
                statusLabel: options.statusLabel,
                approved: options.approved,
                message: options.message,
                applicationsUrl: myApplicationsUrl(),
                logoUrl: logoUrl(),
            },
        );
    } catch (error) {
        logger.error(
            { err: error, applicationId: application.id },
            "Failed to queue application decision email",
        );
    }
}
