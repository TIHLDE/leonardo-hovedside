import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { config } from "@dotenvx/dotenvx";
import { uniq } from "es-toolkit";
import { z } from "zod";

function findEnvFile(): string | undefined {
    let dir = resolve(".");
    while (true) {
        const candidate = join(dir, ".env");
        if (existsSync(candidate)) return candidate;
        const parent = dirname(dir);
        if (parent === dir) return undefined;
        dir = parent;
    }
}

if (process.env.NODE_ENV !== "test") {
    try {
        const envPath = findEnvFile();
        if (envPath) {
            config({
                path: envPath,
                ignore: ["MISSING_ENV_FILE"],
                quiet: true,
            });
        }
    } catch (e) {
        console.warn("⚠️ Could not load .env file, proceeding without it.");
    }
}

const toBoolean =
    ({ defaultVal }: { defaultVal: boolean }) =>
    (val: string | undefined) => {
        if (!val) {
            return defaultVal;
        }

        return val.toLowerCase() === "true" || val === "1";
    };

const PRODUCTION_WEBSITE_ORIGINS = [
    "https://industrielldesign.no",
    "https://www.industrielldesign.no",
    "https://ny.industrielldesign.no",
];

function toOrigin(url: string): string {
    try {
        return new URL(url).origin;
    } catch {
        return url;
    }
}

function toEmailAddress(sender: string): string {
    const angled = /<([^>]+)>/.exec(sender);
    return (angled?.[1] ?? sender).trim().toLowerCase();
}

const envSchema = z
    .object({
        ROOT_URL: z.string().default("http://localhost:4000"),
        WEBSITE_URL: z.string().optional(),
        EXTRA_WEBSITE_ORIGINS: z.string().optional(),
        PORT: z
            .string()
            .default("4000")
            .transform((val) => Number(val)),
        WEBHOOK_URL: z.string().optional().default(""),
        TRUSTED_PROXY_COUNT: z
            .string()
            .default("1")
            .transform((val) => Number(val))
            .pipe(z.number().int().min(0)),
        NODE_ENV: z
            .enum(["production", "development", "test"])
            .default("development"),
        MAX_TEST_WORKERS: z
            .string()
            .default("1")
            .transform((val) => Number(val)),

        AUTH_SECRET: z.string().default(""),

        DATABASE_URL: z.string().default(""),
        SEED_DB: z
            .string()
            .optional()
            .transform(toBoolean({ defaultVal: false })),
        REDIS_URL: z.string().default("redis://localhost:6379"),

        S3_ENDPOINT: z.string().default("localhost:9000"),
        S3_ACCESS_KEY_ID: z.string().default("minioadmin"),
        S3_SECRET_ACCESS_KEY: z.string().default("minioadmin"),
        S3_BUCKET_NAME: z.string().default("leonardo-files"),
        S3_REGION: z.string().default("us-east-1"),
        S3_USE_SSL: z
            .string()
            .optional()
            .transform(toBoolean({ defaultVal: false })),
        S3_FORCE_PATH_STYLE: z
            .string()
            .optional()
            .transform(toBoolean({ defaultVal: true })),

        TURNSTILE_SECRET_KEY: z.string().optional(),

        FEIDE_CLIENT_ID: z.string().default(""),
        FEIDE_CLIENT_SECRET: z.string().default(""),

        MAIL_HOST: z.string().optional(),
        MAIL_PORT: z
            .string()
            .default("587")
            .transform((val) => Number(val)),
        MAIL_USER: z.string().optional(),
        MAIL_PASS: z.string().optional(),
        MAIL_FROM: z.string().default("no-reply@industrielldesign.no"),
        MAIL_ALLOWED_FROM: z.string().default(""),
        EMAIL_API_KEY: z.string().default("test-email-api-key"),
        COMPANY_CONTACT_EMAIL: z
            .string()
            .default("bedriftskontakt@industrielldesign.no"),
        WHISTLEBLOWING_EMAIL: z
            .string()
            .default("varsling@industrielldesign.no"),
        ACCOUNT_APPROVAL_NOTIFY_EMAIL: z
            .string()
            .default("websjef@industrielldesign.no"),
        ACCOUNT_HELP_EMAIL: z.string().default("websjef@industrielldesign.no"),
        EMAIL_PROXY_URL: z.string().optional(),
        EMAIL_PROXY_KEY: z.string().optional(),

        EXPO_ACCESS_TOKEN: z.string().optional(),

        VIPPS_SUBSCRIPTION_KEY: z.string().optional(),
        VIPPS_CLIENT_ID: z.string().optional(),
        VIPPS_CLIENT_SECRET: z.string().optional(),
        VIPPS_MERCHANT_SERIAL_NUMBER: z.string().optional(),
        REFRESH_VIPPS_WEBHOOKS: z
            .string()
            .optional()
            .transform(toBoolean({ defaultVal: false })),
        VIPPS_TEST_MODE: z
            .string()
            .optional()
            .transform(toBoolean({ defaultVal: false })),
    })
    .transform((vals) => {
        const websiteUrl =
            vals.WEBSITE_URL ||
            (vals.NODE_ENV === "production"
                ? "https://industrielldesign.no"
                : "http://localhost:3000");

        const extraOrigins = vals.EXTRA_WEBSITE_ORIGINS
            ? vals.EXTRA_WEBSITE_ORIGINS.split(",")
                  .map((origin) => origin.trim())
                  .filter(Boolean)
            : vals.NODE_ENV === "production"
              ? PRODUCTION_WEBSITE_ORIGINS
              : [];

        const allowedFrom = vals.MAIL_ALLOWED_FROM.split(",")
            .map((address) => address.trim())
            .filter(Boolean);

        const resolved = {
            ...vals,
            WEBSITE_URL: websiteUrl,
            MAIL_ALLOWED_FROM_LIST: uniq(
                [vals.MAIL_FROM, ...allowedFrom].map(toEmailAddress),
            ),
            WEBSITE_ORIGINS: uniq([websiteUrl, ...extraOrigins].map(toOrigin)),
        };

        if (!resolved.WEBHOOK_URL) {
            return { ...resolved, WEBHOOK_URL: resolved.ROOT_URL };
        }

        console.warn(`🪝 Using custom webhook URL: ${resolved.WEBHOOK_URL}`);
        return resolved;
    });

type Env = z.infer<typeof envSchema>;
type EnvInput = z.input<typeof envSchema>;

let _env: Env | undefined;

const LEGACY_ENV_ALIASES: Record<string, string> = {
    AUTH_SECRET: "BETTER_AUTH_SECRET",
};

function withLegacyAliases(source: NodeJS.ProcessEnv): NodeJS.ProcessEnv {
    const resolved = { ...source };

    for (const [current, legacy] of Object.entries(LEGACY_ENV_ALIASES)) {
        if (!resolved[current] && source[legacy]) {
            resolved[current] = source[legacy];
            console.warn(
                `⚠️ ${legacy} is deprecated — rename it to ${current}.`,
            );
        }
    }

    return resolved;
}

export function parseEnv(source: NodeJS.ProcessEnv): Env {
    return envSchema.parse(withLegacyAliases(source));
}

function getEnv(): Env {
    if (!_env) {
        _env = parseEnv(process.env);
    }
    return _env;
}

export const env: Env = new Proxy({} as Env, {
    get(_, prop: string) {
        return getEnv()[prop as keyof Env];
    },
});

export type { Env, EnvInput };
