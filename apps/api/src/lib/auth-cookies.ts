const SESSION_COOKIE_SUFFIXES = [".session_token", ".session_data"];

function cookieName(setCookie: string): string | null {
    const name = setCookie.split("=")[0]?.trim();
    return name ? name : null;
}

function isSessionCookie(name: string): boolean {
    return SESSION_COOKIE_SUFFIXES.some((suffix) => name.endsWith(suffix));
}

function hasDomainAttribute(setCookie: string): boolean {
    return /;\s*domain=/i.test(setCookie);
}

function expiredHostOnlyCookie(name: string, secure: boolean): string {
    return [
        `${name}=`,
        "Path=/",
        "Max-Age=0",
        "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
        "HttpOnly",
        "SameSite=Lax",
        ...(secure ? ["Secure"] : []),
    ].join("; ");
}

export function clearStaleHostOnlySessionCookies(response: Response): Response {
    const setCookies = response.headers.getSetCookie();
    if (setCookies.length === 0) return response;

    const cleared = new Set<string>();
    const additions: string[] = [];

    for (const setCookie of setCookies) {
        const name = cookieName(setCookie);

        if (!name || cleared.has(name)) continue;
        if (!isSessionCookie(name)) continue;
        if (!hasDomainAttribute(setCookie)) continue;

        cleared.add(name);
        additions.push(
            expiredHostOnlyCookie(
                name,
                name.startsWith("__Secure-") || /;\s*secure/i.test(setCookie),
            ),
        );
    }

    if (additions.length === 0) return response;

    const headers = new Headers(response.headers);
    for (const addition of additions) {
        headers.append("set-cookie", addition);
    }

    return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
    });
}
