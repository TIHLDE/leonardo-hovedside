import { env } from "@leonardo/core/env";
import Bowser from "bowser";
import type { Context } from "hono";
import { isbotMatch } from "isbot";

const MAX_HEADER_LENGTH = 512;
const MAX_PARSED_LENGTH = 128;

const DEVICE_TYPES = ["desktop", "mobile", "tablet", "tv", "bot"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

function toDeviceType(value: string | undefined): DeviceType | undefined {
    return DEVICE_TYPES.find((type) => type === value);
}

export type ClientInfo = {
    ip?: string;
    userAgent?: string;
    ua: {
        browser?: string;
        os?: string;
        device?: DeviceType;
        isBot: boolean;
        botMatch?: string;
    };
};

function truncate(
    value: string | undefined,
    maxLength: number = MAX_HEADER_LENGTH,
): string | undefined {
    if (!value) return undefined;
    return value.length > maxLength ? value.slice(0, maxLength) : value;
}

export function clientIpFromChain(
    forwardedFor: string | undefined,
    trustedProxies: number,
): string | undefined {
    if (!forwardedFor || trustedProxies < 1) return undefined;
    const entries = forwardedFor
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean);
    if (entries.length === 0) return undefined;
    return entries[Math.max(0, entries.length - trustedProxies)];
}

function socketAddress(c: Context): string | undefined {
    const server = c.env as
        | { requestIP?: (request: Request) => { address: string } | null }
        | undefined;
    try {
        return server?.requestIP?.(c.req.raw)?.address;
    } catch {
        return undefined;
    }
}

export function parseUserAgent(
    userAgent: string | undefined,
): ClientInfo["ua"] {
    if (!userAgent) return { isBot: false };

    const match = isbotMatch(userAgent);
    let parsed: Bowser.Parser.ParsedResult | undefined;
    try {
        parsed = Bowser.parse(userAgent);
    } catch {}

    return {
        browser: truncate(parsed?.browser.name, MAX_PARSED_LENGTH),
        os: truncate(parsed?.os.name, MAX_PARSED_LENGTH),
        device: toDeviceType(parsed?.platform.type),
        isBot: match !== null,
        botMatch: truncate(match ?? undefined, MAX_PARSED_LENGTH),
    };
}

export function getClientInfo(
    c: Context,
    trustedProxies: number = env.TRUSTED_PROXY_COUNT,
): ClientInfo {
    const forwardedFor = c.req.header("x-forwarded-for");
    const userAgent = c.req.header("user-agent");
    const ua = parseUserAgent(userAgent);

    return {
        ip: clientIpFromChain(forwardedFor, trustedProxies) ?? socketAddress(c),
        ...(ua.isBot ? { userAgent: truncate(userAgent) } : {}),
        ua,
    };
}

export function rateLimitClientKey(c: Context): string {
    return getClientInfo(c).ip ?? "unknown";
}
