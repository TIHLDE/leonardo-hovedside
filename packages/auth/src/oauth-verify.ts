import { jwtVerify, createLocalJWKSet } from "jose";
import { type JWTPayload, resolveBaseURL } from "better-auth";
import type { AuthInstance } from "./index";
import { z } from "zod";

export type VerifiedAccessToken = {
    sub: string;
    clientId: string;
    scopes: string[];
    sessionId?: string;
    payload: JWTPayload;
};

const accessTokenPayloadSchema = z
    .object({
        sub: z.string().min(1),
        azp: z.string().min(1),
        scope: z.string(),
        sid: z.string().min(1),
        nonce: z.never().optional(),
        auth_time: z.never().optional(),
        acr: z.never().optional(),
    })
    .transform(({ azp, sid, scope, sub }) => ({
        sub,
        clientId: azp,
        scopes: scope.split(/\s+/).filter(Boolean),
        sessionId: sid,
    }));

function isOwnAuthBaseURL(auth: AuthInstance, candidate: unknown): boolean {
    if (typeof candidate !== "string") return false;
    const match = /^(https?:\/\/)([^/?#]+)/i.exec(candidate);
    const authority = match?.[2];
    if (!match || !authority || authority.includes("@")) return false;
    if (!URL.canParse(`${match[1]}${authority}/`)) return false;
    const { baseURL, basePath } = auth.options;
    try {
        const resolved = resolveBaseURL(
            baseURL,
            basePath ?? "/api/auth",
            new Request(`${match[1]}${authority}/`, {
                headers: { host: authority },
            }),
            false,
            false,
        );
        return resolved === candidate;
    } catch {
        return false;
    }
}

export async function verifyJWTAccessToken(
    auth: AuthInstance,
    token: string | undefined,
): Promise<VerifiedAccessToken | null> {
    if (!token) return null;
    if (token.split(".").length !== 3) return null;

    try {
        const jwks = await auth.api.getJwks();
        const jwksSet = createLocalJWKSet(jwks);

        const { payload } = await jwtVerify(token, jwksSet, {
            requiredClaims: ["iss", "aud", "exp", "iat", "sub"],
        });

        if (!isOwnAuthBaseURL(auth, payload.iss)) return null;
        const audiences = Array.isArray(payload.aud)
            ? payload.aud
            : [payload.aud];
        if (!audiences.some((aud) => isOwnAuthBaseURL(auth, aud))) {
            return null;
        }

        const parsed = accessTokenPayloadSchema.safeParse(payload);
        if (!parsed.success) return null;

        return {
            ...parsed.data,
            payload,
        };
    } catch {
        return null;
    }
}
