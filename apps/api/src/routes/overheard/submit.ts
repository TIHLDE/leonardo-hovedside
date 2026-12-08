import { schema } from "@leonardo/db";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { submitOverheardResponseSchema, submitOverheardSchema } from "./schema";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_SECONDS = 60 * 60;

function rateLimitKey(forwardedFor: string | undefined) {
    const ip = forwardedFor?.split(",")[0]?.trim();
    return `overheard-submit:${ip || "unknown"}`;
}

export const submitRoute = route().post(
    "/",
    describeRoute({
        tags: ["overheard"],
        summary: "Submit a quote",
        operationId: "submitOverheard",
        description:
            "Public and anonymous: who sent the quote is not stored. The quote waits for the board to approve it before it is shown. Rate limited per client.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: submitOverheardResponseSchema,
            description: "Quote received and waiting for review",
        })
        .badRequest({ description: "Invalid input" })
        .response({
            statusCode: 429,
            description: "Too many submissions from this client",
        })
        .build(),
    validator("json", submitOverheardSchema),
    async (c) => {
        const body = c.req.valid("json");
        const { cache, db } = c.get("ctx");

        const key = rateLimitKey(c.req.header("x-forwarded-for"));
        const attempts = Number(await cache.getString(key)) || 0;
        if (attempts >= RATE_LIMIT_MAX) {
            throw new HTTPException(429, {
                message:
                    "Du har sendt inn mange sitater. Prøv igjen om en time.",
            });
        }
        await cache.setString(
            key,
            String(attempts + 1),
            RATE_LIMIT_WINDOW_SECONDS,
        );

        await db.insert(schema.overheardQuote).values({
            text: body.text,
            saidBy: body.saidBy ?? null,
        });

        return c.json(
            { message: "Takk! Styret ser på sitatet før det publiseres." },
            201,
        );
    },
);
