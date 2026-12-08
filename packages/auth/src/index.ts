import { AsyncLocalStorage } from "node:async_hooks";
import {
    betterAuth,
    type BetterAuthOptions,
    type DBAdapter,
} from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import {
    admin,
    captcha,
    customSession,
    jwt,
    openAPI,
    username,
} from "better-auth/plugins";
import { oauthProvider } from "@better-auth/oauth-provider";
import {
    oauthProviderAuthServerMetadata,
    oauthProviderOpenIdConfigMetadata,
} from "@better-auth/oauth-provider";
import { and, eq } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { DbRelations } from "@leonardo/db";
import { account, user } from "@leonardo/db/schema";
import type { EmailService, CacheService } from "@leonardo/core/services";
import { uniq } from "es-toolkit";
import { env } from "@leonardo/core/env";
import { getUserPermissions, hasPermission } from "./rbac/permissions";
import {
    feidePlugin,
    recoverMissingBaselineRole,
    redirectToPasswordSetupAfterRevoke,
    revokeUnprovenCredentials,
    syncFeideHook,
} from "./feide";
import { syncDeEldstesRaad } from "./de-eldstes-raad";
import { sessionUserFields } from "./session-user";

const OAUTH_CLIENT_REFERENCE = "leonardo";

const OAUTH_CLIENT_ACTION_PERMISSIONS: Record<
    | "create"
    | "read"
    | "list"
    | "update"
    | "rotate"
    | "delete"
    | "configure-client-credentials-scopes",
    string[]
> = {
    create: ["oauth-clients:create", "oauth-clients:manage"],
    read: ["oauth-clients:view", "oauth-clients:manage"],
    list: ["oauth-clients:view", "oauth-clients:manage"],
    update: ["oauth-clients:update", "oauth-clients:manage"],
    rotate: ["oauth-clients:update", "oauth-clients:manage"],
    delete: ["oauth-clients:delete", "oauth-clients:manage"],
    "configure-client-credentials-scopes": ["oauth-clients:manage"],
};

const isFeideConfigured = Boolean(
    env.FEIDE_CLIENT_ID && env.FEIDE_CLIENT_SECRET,
);

const STUD_NTNU_EMAIL_PATTERN =
    /^([a-z0-9]+(?:[._-][a-z0-9]+)*)@stud\.ntnu\.no$/;

export function usernameFromStudentEmail(
    email: string | undefined,
): string | undefined {
    if (typeof email !== "string") return undefined;
    return STUD_NTNU_EMAIL_PATTERN.exec(email.trim().toLowerCase())?.[1];
}

const APPROVAL_MAILS_PER_HOUR = 10;
const approvalMailTimes: number[] = [];

async function notifyApprovalQueue(
    email: EmailService,
    frontendUrl: string,
    member: { name: string; email: string; username: string | null },
): Promise<void> {
    const now = Date.now();
    const hourAgo = now - 60 * 60 * 1000;
    while (approvalMailTimes.length > 0 && approvalMailTimes[0]! < hourAgo) {
        approvalMailTimes.shift();
    }
    if (approvalMailTimes.length >= APPROVAL_MAILS_PER_HOUR) {
        console.warn(
            "Suppressed an approval-queue notification: hourly cap reached.",
        );
        return;
    }
    approvalMailTimes.push(now);

    try {
        await email.sendEmail(
            {
                from: env.MAIL_FROM,
                to: env.ACCOUNT_APPROVAL_NOTIFY_EMAIL,
                subject: "Ny bruker venter på godkjenning",
            },
            {
                type: "text",
                text: [
                    `${member.name} har registrert seg på industrielldesign.no og venter på godkjenning.`,
                    "",
                    `E-post: ${member.email}`,
                    `Brukernavn: ${member.username ?? "(ikke satt)"}`,
                    "",
                    `Godkjenn her: ${frontendUrl}/admin/brukere`,
                ].join("\n"),
            },
        );
    } catch (error) {
        console.error("Failed to notify the approval queue:", error);
    }
}

const USERNAME_PATTERN = /^[a-z0-9]{1,15}$/;

const SELF_CHOSEN_USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{1,28}[a-z0-9]$/;

export function usernameFromEmailLocalPart(
    email: string | undefined,
): string | undefined {
    if (typeof email !== "string") return undefined;
    const localPart = email.trim().toLowerCase().split("@")[0] ?? "";
    return SELF_CHOSEN_USERNAME_PATTERN.test(localPart) ? localPart : undefined;
}

function normaliseUsername(value: unknown): string | undefined {
    if (typeof value !== "string") return undefined;
    const trimmed = value.trim().toLowerCase();
    return trimmed.length > 0 ? trimmed : undefined;
}

const trustedSignUpStore = new AsyncLocalStorage<{ username?: string }>();

export function runTrustedSignUp<T>(
    username: string | undefined,
    fn: () => Promise<T>,
): Promise<T> {
    if (username === undefined) {
        return trustedSignUpStore.run({}, fn);
    }

    const normalised = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(normalised)) {
        throw new APIError("BAD_REQUEST", {
            message:
                "Brukernavnet kan bare inneholde små bokstaver og tall, og maks 15 tegn.",
        });
    }
    return trustedSignUpStore.run({ username: normalised }, fn);
}

export function sharedParentDomain(a: string, b: string): string | undefined {
    const hostA = new URL(a).hostname;
    const hostB = new URL(b).hostname;
    if (hostA === hostB) return undefined;

    const labelsA = hostA.split(".");
    const labelsB = hostB.split(".");
    const shared: string[] = [];
    while (
        labelsA.length > 0 &&
        labelsB.length > 0 &&
        labelsA.at(-1) === labelsB.at(-1)
    ) {
        shared.unshift(labelsA.pop() as string);
        labelsB.pop();
    }

    if (shared.length < 2) return undefined;
    return shared.join(".");
}

export interface CreateAuthOptions {
    isDevMode?: boolean;

    secret: string;

    urls: {
        frontend: string;
        backend: string;
        basePath: string;
        additionalTrusted: string[];
    };

    services: {
        database: (options: BetterAuthOptions) => DBAdapter<BetterAuthOptions>;
        db: NodePgDatabase<DbRelations>;
        email: EmailService;
        cache: CacheService;
    };

    oauth: {
        pages: {
            login: string;
            consent: string;
        };
    };

    turnstile?: {
        secretKey: string;
        hostnames: string[];
    };

    /// Used only for tests to make them not use expensive hashing algorithms
    DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM: boolean;
}

export function withFrontendCallback(
    rawUrl: string,
    frontendOrigin: string,
): string {
    try {
        const url = new URL(rawUrl);
        const callback = url.searchParams.get("callbackURL") ?? "/";
        if (callback.startsWith("/")) {
            url.searchParams.set(
                "callbackURL",
                new URL(callback, frontendOrigin).toString(),
            );
        }
        return url.toString();
    } catch {
        return rawUrl;
    }
}

function preferredUsernameClaim(
    u: Record<string, unknown> | null | undefined,
): Record<string, string> {
    const username = u?.username;
    return typeof username === "string" && username.length > 0
        ? { preferred_username: username }
        : {};
}

const TURNSTILE_ACTIONS = {
    "/sign-up/email": "signup",
    "/request-password-reset": "passwordreset",
} as const;

function turnstilePlugin(turnstile: CreateAuthOptions["turnstile"]) {
    const [first, ...rest] = Object.entries(TURNSTILE_ACTIONS).map(
        ([endpoint, action]) =>
            captcha({
                provider: "cloudflare-turnstile",
                secretKey: turnstile?.secretKey ?? "",
                endpoints: [endpoint],
                expectedAction: action,
                allowedHostnames: turnstile?.hostnames,
            }),
    );
    if (!first) throw new Error("TURNSTILE_ACTIONS is empty");
    return {
        ...first,
        onRequest: async (...args: Parameters<typeof first.onRequest>) => {
            if (!turnstile) return undefined;
            for (const plugin of [first, ...rest]) {
                const result = await plugin.onRequest(...args);
                if (result) return result;
            }
            return undefined;
        },
    };
}

function secondaryStorageFrom(
    cache: CacheService,
): NonNullable<BetterAuthOptions["secondaryStorage"]> {
    return {
        get: (key) => cache.get(key),
        getAndDelete: (key) => cache.getAndDelete(key),
        increment: (key, ttl) => cache.increment(key, ttl),
        set: (key, value, ttl) => cache.set(key, value, ttl),
        delete: (key) => cache.delete(key),
    };
}

export function createAuth(options: CreateAuthOptions) {
    const isProd = options.isDevMode !== true;

    const permissionClaims = async (userId: string) => {
        const permissions = await getUserPermissions(
            { db: options.services.db },
            userId,
        );
        return { permissions: uniq(permissions) };
    };

    if (isProd && options.DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM === true) {
        throw new Error(
            `DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM was enabled in production environment`,
        );
    }

    if (isProd && !options.secret) {
        throw new Error(
            "AUTH_SECRET must be set in production; refusing to start with an unsigned auth instance",
        );
    }

    const cookieDomain = sharedParentDomain(
        options.urls.frontend,
        options.urls.backend,
    );

    return betterAuth({
        appName: "Leonardo",
        secret: options.secret || undefined,
        database: options.services.database,
        baseURL: {
            allowedHosts: [
                options.urls.frontend,
                options.urls.backend,
                ...(options.isDevMode ? ["*localhost*"] : []),
            ],
            protocol: isProd ? "https" : "http",
            fallback: options.urls.backend,
        },

        secondaryStorage: options.services.cache
            ? secondaryStorageFrom(options.services.cache)
            : undefined,

        basePath: options.urls.basePath,
        trustedOrigins: [
            options.urls.backend,
            options.urls.frontend,
            ...options.urls.additionalTrusted,
            ...(options.isDevMode ? ["http://localhost:*"] : []),
        ],

        emailAndPassword: {
            enabled: true,
            requireEmailVerification: true,
            autoSignIn: true,
            async sendResetPassword({ user: u, url }) {
                await options.services.email.sendPasswordResetMail({
                    to: u.email,
                    url: withFrontendCallback(url, options.urls.frontend),
                });
            },
            async onPasswordReset({ user: u }) {
                await options.services.db
                    .update(user)
                    .set({ emailVerified: true })
                    .where(eq(user.id, u.id));

                await options.services.db
                    .update(account)
                    .set({ passwordSource: null })
                    .where(
                        and(
                            eq(account.userId, u.id),
                            eq(account.providerId, "credential"),
                        ),
                    );
            },
            ...(options.DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM && !isProd
                ? {
                      password: {
                          async hash(password: string) {
                              return password;
                          },
                          async verify({ hash, password }) {
                              if (hash === password) return true;
                              return false;
                          },
                      },
                  }
                : {}),
        },

        emailVerification: {
            sendOnSignUp: true,
            autoSignInAfterVerification: true,
            sendVerificationEmail: async ({ user: u, url }) => {
                await options.services.email.sendVerifyEmailMail({
                    to: u.email,
                    url: withFrontendCallback(url, options.urls.frontend),
                });
            },
        },

        user: {
            additionalFields: {
                approvalStatus: {
                    type: ["pending", "approved"],
                    required: false,
                    input: false,
                    returned: false,
                    index: true,
                },
                approvedAt: {
                    type: "date",
                    required: false,
                    input: false,
                    returned: false,
                },
                approvedBy: {
                    type: "string",
                    required: false,
                    input: false,
                    returned: false,
                },
            },
        },

        account: {
            additionalFields: {
                passwordSource: {
                    type: ["migrated"],
                    required: false,
                    input: false,
                    returned: false,
                },
            },
            accountLinking: {
                allowDifferentEmails: true,

                requireLocalEmailVerified: false,
            },
        },

        databaseHooks: {
            user: {
                create: {
                    before: async (data, ctx) => {
                        if (
                            ctx?.path !== "/sign-up/email" ||
                            trustedSignUpStore.getStore()
                        ) {
                            return;
                        }
                        return { data: { ...data, approvalStatus: "pending" } };
                    },
                    after: async (created) => {
                        if (created.approvalStatus !== "pending") return;
                        await notifyApprovalQueue(
                            options.services.email,
                            options.urls.frontend,
                            {
                                name: created.name,
                                email: created.email,
                                username:
                                    typeof created.username === "string"
                                        ? created.username
                                        : null,
                            },
                        );
                    },
                },
            },

            account: {
                create: {
                    before: async (data) => {
                        if (data.providerId !== "feide") return;
                        await revokeUnprovenCredentials(
                            options.services.db,
                            data.userId,
                        );
                    },
                },
            },

            session: {
                create: {
                    after: async (session) => {
                        try {
                            await syncDeEldstesRaad(
                                options.services.db,
                                session.userId,
                            );
                        } catch (error) {
                            console.error(
                                "Failed to sync De Eldstes Raad membership",
                                error,
                            );
                        }

                        try {
                            await recoverMissingBaselineRole(
                                options.services.db,
                                session.userId,
                            );
                        } catch (error) {
                            console.error(
                                "Failed to recover a missing baseline role",
                                error,
                            );
                        }
                    },
                },
            },
        },

        session: {
            expiresIn: 60 * 60 * 24 * 30,
            updateAge: 60 * 60 * 24,
            storeSessionInDatabase: true,
            cookieCache: { enabled: true, maxAge: 60 * 5 },
        },

        advanced: {
            cookiePrefix: "leonardo",
            useSecureCookies: isProd,
            crossSubDomainCookies: cookieDomain
                ? { enabled: true, domain: cookieDomain }
                : { enabled: false },
            defaultCookieAttributes: {
                httpOnly: true,
                sameSite: "lax",
                secure: isProd,
            },
        },

        hooks: {
            before: createAuthMiddleware(async (ctx) => {
                if (ctx.request && ctx.path.startsWith("/admin/")) {
                    throw new APIError("NOT_FOUND");
                }

                if (ctx.path !== "/sign-up/email") return;

                const rawEmail = ctx.body?.email;
                const email =
                    typeof rawEmail === "string"
                        ? rawEmail.trim().toLowerCase()
                        : "";

                const trusted = trustedSignUpStore.getStore();
                const studUsername = usernameFromStudentEmail(email);
                const chosenUsername = trusted
                    ? undefined
                    : normaliseUsername(ctx.body?.username);

                if (chosenUsername && !studUsername) {
                    if (
                        !SELF_CHOSEN_USERNAME_PATTERN.test(chosenUsername) ||
                        chosenUsername.length > 30
                    ) {
                        throw new APIError("BAD_REQUEST", {
                            message:
                                "Brukernavnet må være 3–30 tegn og kan bare inneholde små bokstaver, tall, punktum, bindestrek og understrek.",
                        });
                    }
                }

                const derivedUsername =
                    trusted?.username ??
                    studUsername ??
                    (chosenUsername || usernameFromEmailLocalPart(email));

                if (!derivedUsername) {
                    throw new APIError("BAD_REQUEST", {
                        message: trusted
                            ? "Registrering krever en @stud.ntnu.no-adresse."
                            : "Vi klarte ikke å lage et brukernavn fra e-postadressen din. Velg et selv.",
                    });
                }

                const takenBy = await options.services.db.query.user.findFirst({
                    where: { username: derivedUsername },
                    columns: { id: true },
                });
                if (takenBy) {
                    throw new APIError("CONFLICT", {
                        message:
                            trusted || studUsername
                                ? "Det finnes allerede en bruker med dette NTNU-brukernavnet. Logg inn med Feide i stedet, eller bruk «glemt passord»."
                                : `Brukernavnet «${derivedUsername}» er opptatt. Velg et annet.`,
                    });
                }

                return {
                    context: {
                        body: { ...ctx.body, email, username: derivedUsername },
                    },
                };
            }),
            after: createAuthMiddleware(async (ctx) => {
                if (!isFeideConfigured) return;

                try {
                    redirectToPasswordSetupAfterRevoke(
                        ctx,
                        options.urls.frontend,
                    );
                } catch (error) {
                    console.error(
                        "Failed to redirect to password setup after credential revoke:",
                        error,
                    );
                }

                try {
                    await syncFeideHook(ctx, { db: options.services.db });
                } catch (error) {
                    console.error("Feide sync failed after callback:", error);
                }
            }),
        },

        disabledPaths: ["/token"],

        plugins: [
            admin(),
            openAPI(),
            feidePlugin(options.services.db),
            username({
                usernameValidator: (value) => /^[a-zA-Z0-9_.-]+$/.test(value),
            }),
            jwt({
                disableSettingJwtHeader: true,
            }),

            oauthProvider({
                loginPage: options.oauth.pages.login,
                consentPage: options.oauth.pages.consent,

                scopes: ["openid", "profile", "email", "offline_access"],

                resources: [
                    {
                        identifier: `${options.urls.backend.replace(/\/+$/, "")}${options.urls.basePath}`,
                        name: "Leonardo API",
                    },
                ],

                enforcePerClientResources: false,

                customAccessTokenClaims: async ({ user: u }) =>
                    u ? await permissionClaims(u.id) : {},
                customIdTokenClaims: ({ user: u }) => preferredUsernameClaim(u),
                customUserInfoClaims: async ({ user: u }) => ({
                    ...preferredUsernameClaim(u),
                    ...(u ? await permissionClaims(u.id) : {}),
                }),

                clientReference: () => OAUTH_CLIENT_REFERENCE,

                clientPrivileges: async ({ action, user: u }) =>
                    u
                        ? await hasPermission(
                              { db: options.services.db },
                              u.id,
                              OAUTH_CLIENT_ACTION_PERMISSIONS[action],
                          )
                        : false,

                prefix: {
                    clientSecret: "leonardo_cs_",
                    accessToken: "leonardo_at_",
                    idToken: "leonardo_idt_",
                    opaqueAccessToken: "leonardo_oat_",
                    refreshToken: "leonardo_rt_",
                },
            }),

            turnstilePlugin(options.turnstile),

            customSession(async ({ user, session }) => {
                const db = options.services.db;

                const [fields, permissions, groups] = await Promise.all([
                    sessionUserFields(db, user.id),
                    getUserPermissions({ db }, user.id),
                    db.query.groupMembership.findMany({
                        where: { userId: user.id },
                        with: { group: true },
                    }),
                ]);

                return {
                    user: { ...user, ...fields },
                    session,
                    permissions: uniq(permissions),
                    groups: groups.map((g) => ({
                        slug: g.groupSlug,
                        name: g.group.name,
                        type: g.group.type,
                        logoUrl: g.group.logoUrl,
                        role: g.role,
                    })),
                };
            }),
        ],
    });
}

export type AuthInstance = ReturnType<typeof createAuth>;
export type AuthSession = AuthInstance["$Infer"]["Session"]["session"];
export type AuthUser = AuthInstance["$Infer"]["Session"]["user"];

export type ExtendedSession = AuthInstance["$Infer"]["Session"];

export function createOAuthServerMetadata(auth: AuthInstance) {
    return oauthProviderAuthServerMetadata(auth, {
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET",
        },
    });
}

export function createOAuthOpenIDConfigMetadata(auth: AuthInstance) {
    return oauthProviderOpenIdConfigMetadata(auth, {
        headers: {
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET",
        },
    });
}

export { drizzleAdapter } from "better-auth/adapters/drizzle";
export { sessionUserFields } from "./session-user";
