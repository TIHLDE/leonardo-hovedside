const DEFAULT_TIMEOUT_MS = 15_000;

export type FetchWithTimeoutInit = RequestInit & { timeoutMs?: number };

export async function fetchWithTimeout(
    input: string | URL | Request,
    init: FetchWithTimeoutInit = {},
): Promise<Response> {
    const { timeoutMs = DEFAULT_TIMEOUT_MS, signal, ...rest } = init;
    const timeout = AbortSignal.timeout(timeoutMs);

    try {
        return await fetch(input, {
            ...rest,
            signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
        });
    } catch (error) {
        if (timeout.aborted && !signal?.aborted) {
            throw new Error(
                `Request to ${requestUrlOf(input)} timed out after ${timeoutMs} ms`,
                { cause: error },
            );
        }

        throw error;
    }
}

function requestUrlOf(input: string | URL | Request): string {
    const href =
        typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url;

    try {
        const url = new URL(href);
        return url.protocol === "http:" || url.protocol === "https:"
            ? `${url.origin}${url.pathname}`
            : url.protocol;
    } catch {
        return "the request URL";
    }
}
