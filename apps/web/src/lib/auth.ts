import { API_URL } from "./api";

export type SessionGroup = {
    slug: string;
    name: string;
    type: string;
    role: string;
};

export type Session = {
    user: {
        id: string;
        name: string;
        email: string;
        image: string | null;
        username: string | null;
    };
    permissions: string[];
    groups: SessionGroup[];
};

export class AuthError extends Error {
    constructor(
        readonly status: number,
        readonly code: string | undefined,
    ) {
        super(code ?? `auth svarte ${status}`);
    }
}

async function authRequest<T>(
    path: string,
    init?: { method?: "GET" | "POST"; body?: unknown },
): Promise<T> {
    const response = await fetch(new URL(`/api/auth${path}`, API_URL), {
        method: init?.method ?? "GET",
        credentials: "include",
        headers: {
            accept: "application/json",
            ...(init?.body ? { "content-type": "application/json" } : {}),
        },
        body: init?.body ? JSON.stringify(init.body) : undefined,
    });
    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
            code?: string;
        } | null;
        throw new AuthError(response.status, data?.code);
    }
    return response.json() as Promise<T>;
}

export function absoluteUrl(path: string) {
    return new URL(path, window.location.origin).toString();
}

const isControlCharacter = (char: string) => {
    const code = char.charCodeAt(0);
    return code < 0x20 || code === 0x7f;
};

const SAME_SITE_BASE = "http://leonardo.invalid";

export function safeNext(next: unknown) {
    if (typeof next !== "string" || !next.startsWith("/")) return "/";
    if (next.includes("\\") || [...next].some(isControlCharacter)) return "/";
    const url = new URL(next, SAME_SITE_BASE);
    if (url.origin !== SAME_SITE_BASE) return "/";
    return `${url.pathname}${url.search}${url.hash}`;
}

export function fetchSession() {
    return authRequest<Session | null>("/get-session");
}

export async function signInWithFeide({
    next,
    requestSignUp = false,
}: {
    next: string;
    requestSignUp?: boolean;
}) {
    const loginUrl = `/login?neste=${encodeURIComponent(next)}`;
    const { url } = await authRequest<{ url: string }>("/sign-in/oauth2", {
        method: "POST",
        body: {
            providerId: "feide",
            callbackURL: absoluteUrl(next),
            errorCallbackURL: absoluteUrl(loginUrl),
            requestSignUp,
        },
    });
    window.location.href = url;
}

export function signInWithPassword(identifier: string, password: string) {
    const trimmed = identifier.trim();
    return trimmed.includes("@")
        ? authRequest("/sign-in/email", {
              method: "POST",
              body: { email: trimmed, password },
          })
        : authRequest("/sign-in/username", {
              method: "POST",
              body: { username: trimmed, password },
          });
}

export function requestPasswordReset(email: string) {
    return authRequest("/request-password-reset", {
        method: "POST",
        body: { email: email.trim(), redirectTo: absoluteUrl("/nytt-passord") },
    });
}

export function resetPassword(token: string, newPassword: string) {
    return authRequest("/reset-password", {
        method: "POST",
        body: { token, newPassword },
    });
}

export function signOut() {
    return authRequest("/sign-out", { method: "POST", body: {} });
}

export function initials(name: string) {
    const parts = name.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    const first = parts[0]?.[0] ?? "";
    const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "";
    return `${first}${last}`.toUpperCase();
}
