import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { type DbRelations, schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { Client, type GetPaymentResponse } from "@vippsmobilepay/sdk";
import type { Context } from "hono";
import { getRedis } from "./cache";
import { env } from "./env";

type VippsDb = NodePgDatabase<DbRelations>;

function getVippsClient() {
    if (
        !env.VIPPS_MERCHANT_SERIAL_NUMBER ||
        !env.VIPPS_SUBSCRIPTION_KEY ||
        !env.VIPPS_CLIENT_ID ||
        !env.VIPPS_CLIENT_SECRET
    ) {
        throw new Error(
            "Vipps is not configured properly. Please set VIPPS_MERCHANT_SERIAL_NUMBER, VIPPS_SUBSCRIPTION_KEY, VIPPS_CLIENT_ID, and VIPPS_CLIENT_SECRET in your environment variables.",
        );
    }

    return Client({
        merchantSerialNumber: env.VIPPS_MERCHANT_SERIAL_NUMBER,
        subscriptionKey: env.VIPPS_SUBSCRIPTION_KEY,
        useTestMode: env.VIPPS_TEST_MODE,
    });
}

export interface CreatePaymentParams {
    amount: number;
    currency?: string;
    reference: string;
    userFlow: "WEB_REDIRECT" | "NATIVE_REDIRECT";
    returnUrl: string;
    description: string;
    userPhoneNumber?: string;
}

const PAYMENT_DESCRIPTION_MAX = 100;

export function buildPaymentDescription(
    label: string,
    payerName?: string | null,
): string {
    const name = payerName?.trim();
    const description = name ? `${name} - ${label}` : label;
    return description.slice(0, PAYMENT_DESCRIPTION_MAX);
}

const VIPPS_TOKEN_CACHE_KEY = "vipps:access_token";

function getJwtExpiration(token: string): number | null {
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return null;

        const payloadPart = parts[1];
        if (!payloadPart) return null;

        const payload = JSON.parse(
            Buffer.from(payloadPart, "base64").toString("utf-8"),
        );
        return payload.exp ? payload.exp * 1000 : null;
    } catch {
        return null;
    }
}

async function getVippsToken(): Promise<string> {
    const vipps = getVippsClient();
    const redis = await getRedis();

    const cachedToken = await redis.get(VIPPS_TOKEN_CACHE_KEY);

    if (cachedToken) {
        const expiration = getJwtExpiration(cachedToken);

        if (expiration && expiration > Date.now() + 60000) {
            return cachedToken;
        }
    }

    const tokenResponse = await vipps.auth.getToken(
        env.VIPPS_CLIENT_ID || "",
        env.VIPPS_CLIENT_SECRET || "",
    );

    if (!tokenResponse.ok) {
        throw new Error(
            `Failed to get Vipps token: ${tokenResponse.error instanceof Error ? tokenResponse.error.message : "Unknown error"}`,
        );
    }

    const token = tokenResponse.data.access_token;
    const expiration = getJwtExpiration(token);

    if (expiration) {
        const ttlSeconds = Math.floor((expiration - Date.now()) / 1000);
        if (ttlSeconds > 0) {
            await redis.setEx(VIPPS_TOKEN_CACHE_KEY, ttlSeconds, token);
        }
    }

    return token;
}

export async function createPayment(
    params: CreatePaymentParams,
): Promise<string> {
    const token = await getVippsToken();
    const vipps = getVippsClient();

    const response = await vipps.payment.create(token, {
        amount: {
            currency: (params.currency || "NOK") as "NOK",
            value: params.amount,
        },
        paymentMethod: {
            type: "WALLET",
        },
        customer: params.userPhoneNumber
            ? {
                  phoneNumber: params.userPhoneNumber,
              }
            : undefined,
        reference: params.reference,
        userFlow: params.userFlow,
        returnUrl: params.returnUrl,
        paymentDescription: params.description,
    });

    if (!response.ok) {
        throw new Error(
            `Failed to create payment: ${response.error instanceof Error ? response.error.message : "title" in response.error ? response.error.title : "Unknown error"}`,
        );
    }

    if (!response.data.redirectUrl) {
        throw new Error("Failed to create payment: No redirect URL returned");
    }

    return response.data.redirectUrl;
}

export interface CapturePaymentParams {
    reference: string;
    amount: number;
    currency?: string;
}

export async function capturePayment(
    params: CapturePaymentParams,
): Promise<void> {
    const token = await getVippsToken();
    const vipps = getVippsClient();

    const response = await vipps.payment.capture(token, params.reference, {
        modificationAmount: {
            currency: (params.currency || "NOK") as "NOK",
            value: params.amount,
        },
    });

    if (!response.ok) {
        throw new Error(
            `Failed to capture payment: ${response.error instanceof Error ? response.error.message : "title" in response.error ? response.error.title : "Unknown error"}`,
        );
    }
}

export interface RefundPaymentParams {
    reference: string;
    amount: number;
    currency?: string;
}

export async function refundPayment(
    params: RefundPaymentParams,
): Promise<void> {
    const token = await getVippsToken();
    const vipps = getVippsClient();

    const response = await vipps.payment.refund(token, params.reference, {
        modificationAmount: {
            currency: (params.currency || "NOK") as "NOK",
            value: params.amount,
        },
    });

    if (!response.ok) {
        throw new Error(
            `Failed to refund payment: ${response.error instanceof Error ? response.error.message : "title" in response.error ? response.error.title : "Unknown error"}`,
        );
    }
}

export async function cancelPayment(reference: string): Promise<void> {
    const token = await getVippsToken();
    const vipps = getVippsClient();

    const response = await vipps.payment.cancel(token, reference);

    if (!response.ok) {
        throw new Error(
            `Failed to cancel payment: ${response.error instanceof Error ? response.error.message : "title" in response.error ? response.error.title : "Unknown error"}`,
        );
    }
}

export async function getPaymentDetails(
    reference: string,
): Promise<GetPaymentResponse> {
    const token = await getVippsToken();
    const vipps = getVippsClient();

    const response = await vipps.payment.info(token, reference);

    if (!response.ok) {
        throw new Error(
            `Failed to get payment details: ${response.error instanceof Error ? response.error.message : "title" in response.error ? response.error.title : "Unknown error"}`,
        );
    }

    return response.data;
}

const WEBHOOK_EVENTS = [
    "epayments.payment.created.v1",
    "epayments.payment.aborted.v1",
    "epayments.payment.expired.v1",
    "epayments.payment.cancelled.v1",
    "epayments.payment.captured.v1",
    "epayments.payment.refunded.v1",
    "epayments.payment.authorized.v1",
    "epayments.payment.terminated.v1",
];

const WEBHOOK_API_PATH = "/api/event/payment/webhook";

export async function setupWebhooks(
    db: VippsDb,
): Promise<{ id: string; secret: string }> {
    if (env.VIPPS_TEST_MODE) {
        return { id: "test", secret: "test" };
    }
    const vipps = getVippsClient();
    const vippsToken = await getVippsToken();
    const url = env.WEBHOOK_URL + WEBHOOK_API_PATH;

    const stored = await db.query.vippsWebhook.findFirst({
        where: { url },
    });

    if (stored) {
        if (!env.REFRESH_VIPPS_WEBHOOKS) {
            return { id: stored.id, secret: stored.secret };
        }

        const response = await vipps.webhook.list(vippsToken);
        if (!response.ok) {
            throw new Error("Could not list Vipps webhooks");
        }

        if (response.data.webhooks.some((w) => w.id === stored.id)) {
            await pruneForeignWebhooks(vipps, vippsToken, url, stored.id);
            return { id: stored.id, secret: stored.secret };
        }

        await db
            .delete(schema.vippsWebhook)
            .where(eq(schema.vippsWebhook.id, stored.id));
    }

    const response = await vipps.webhook.register(vippsToken, {
        events: WEBHOOK_EVENTS,
        url,
    });

    if (!response.ok) {
        throw new Error("Could not register Vipps webhook");
    }

    const { id, secret } = response.data;

    await db
        .insert(schema.vippsWebhook)
        .values({ id, secret, url })
        .onConflictDoUpdate({
            target: schema.vippsWebhook.id,
            set: { secret, url },
        });

    await pruneForeignWebhooks(vipps, vippsToken, url, id);

    return { id, secret };
}

async function pruneForeignWebhooks(
    vipps: ReturnType<typeof getVippsClient>,
    token: string,
    url: string,
    keepId: string,
): Promise<void> {
    const listed = await vipps.webhook.list(token);
    if (!listed.ok) return;

    for (const webhook of listed.data.webhooks) {
        if (webhook.url !== url || webhook.id === keepId) continue;
        await vipps.webhook.delete(token, webhook.id);
    }
}

async function getWebhookSecret(db: VippsDb) {
    const url = env.WEBHOOK_URL + WEBHOOK_API_PATH;

    const stored = await db.query.vippsWebhook.findFirst({
        where: { url },
    });

    if (stored) {
        return stored.secret;
    }

    const webhook = await setupWebhooks(db);
    return webhook.secret;
}

export interface VippsWebhookRequestParts {
    method: string;
    pathAndQuery: string;
    host: string;
    date: string;
    contentSha256: string;
    authorization: string;
    rawBody: string;
}

function safeStringEqual(a: string, b: string): boolean {
    const bufferA = Buffer.from(a, "utf-8");
    const bufferB = Buffer.from(b, "utf-8");

    if (bufferA.length !== bufferB.length) {
        return false;
    }

    return timingSafeEqual(bufferA, bufferB);
}

function parseAuthorizationSignature(authorization: string): string | null {
    if (!authorization.startsWith("HMAC-SHA256 ")) {
        return null;
    }

    const match = authorization.match(/Signature=([^&\s]+)/);
    return match?.[1] ?? null;
}

export function verifyVippsWebhookSignature(
    parts: VippsWebhookRequestParts,
    secret: string,
): boolean {
    const providedSignature = parseAuthorizationSignature(parts.authorization);

    if (!providedSignature || !parts.contentSha256 || !parts.date) {
        return false;
    }

    const computedContentHash = createHash("sha256")
        .update(parts.rawBody, "utf-8")
        .digest("base64");

    if (!safeStringEqual(computedContentHash, parts.contentSha256)) {
        return false;
    }

    const stringToSign = `${parts.method}\n${parts.pathAndQuery}\n${parts.date};${parts.host};${computedContentHash}`;

    const expectedSignature = createHmac("sha256", secret)
        .update(stringToSign, "utf-8")
        .digest("base64");

    return safeStringEqual(expectedSignature, providedSignature);
}

export async function verifyVippsWebhookRequest(
    c: Context,
    rawBody: string,
): Promise<boolean> {
    const secret = await getWebhookSecret(c.get("ctx").db);
    const url = new URL(c.req.url);

    return verifyVippsWebhookSignature(
        {
            method: c.req.method,
            pathAndQuery: url.pathname + url.search,
            host: c.req.header("host") ?? url.host,
            date: c.req.header("x-ms-date") ?? c.req.header("date") ?? "",
            contentSha256: c.req.header("x-ms-content-sha256") ?? "",
            authorization: c.req.header("authorization") ?? "",
            rawBody,
        },
        secret,
    );
}
