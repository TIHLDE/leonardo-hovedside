import { createHash } from "node:crypto";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import z from "zod";
import { rateLimitClientKey } from "~/lib/client-info";
import { env } from "~/lib/env";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { reportResponseSchema, reportSchema } from "./schema";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;

function anonymousRateLimitKey(ip: string) {
    return `whistleblowing:${createHash("sha256").update(ip).digest("hex")}`;
}

function replyAddress(contact: string | undefined) {
    if (!contact) return undefined;
    return z.email().safeParse(contact).success ? contact : undefined;
}

export const reportRoute = route().post(
    "/",
    describeRoute({
        tags: ["whistleblowing"],
        summary: "Report something that happened",
        operationId: "submitWhistleblowingReport",
        description:
            "Public and anonymous. The message is e-mailed to the whistleblowing address and is not stored. The sender's IP is only used as a rate-limit key for an hour. Five reports an hour per client.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: reportResponseSchema,
            description: "Report sent",
        })
        .badRequest({ description: "Invalid input" })
        .response({
            statusCode: 429,
            description: "Too many reports from this client",
        })
        .response({
            statusCode: 503,
            description: "The e-mail could not be sent",
        })
        .build(),
    validator("json", reportSchema),
    async (c) => {
        const body = c.req.valid("json");
        const { cache, email } = c.get("ctx");
        const logger = c.get("logger");

        const key = anonymousRateLimitKey(rateLimitClientKey(c));
        const attempts = Number(await cache.getString(key)) || 0;
        if (attempts >= RATE_LIMIT_MAX) {
            throw new HTTPException(429, {
                message: `Du har sendt mange meldinger. Prøv igjen om en time, eller send e-post til ${env.WHISTLEBLOWING_EMAIL}.`,
            });
        }
        await cache.setString(
            key,
            String(attempts + 1),
            RATE_LIMIT_WINDOW_SECONDS,
        );

        try {
            await email.sendEmailTemplate(
                {
                    from: env.MAIL_FROM,
                    to: env.WHISTLEBLOWING_EMAIL,
                    subject: "Si fra: ny melding fra nettsiden",
                    replyTo: replyAddress(body.contact),
                },
                "CustomEmail",
                {
                    content: [
                        { type: "title", content: "Ny melding via «Si fra»" },
                        { type: "text", content: body.message },
                        {
                            type: "text",
                            content: body.contact
                                ? `Ønsker svar på: ${body.contact}`
                                : "Avsenderen er anonym og ønsker ikke svar.",
                        },
                    ],
                    logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                },
            );
        } catch (error) {
            logger.error(
                { err: error },
                "Failed to send whistleblowing report",
            );
            throw new HTTPException(503, {
                message: `Meldingen ble ikke sendt. Send den på e-post til ${env.WHISTLEBLOWING_EMAIL}.`,
            });
        }

        return c.json(
            { message: "Takk. Meldingen er sendt til varslingsorganet." },
            201,
        );
    },
);
