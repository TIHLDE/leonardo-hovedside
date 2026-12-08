import type { paths } from "@leonardo/sdk";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";

type GetPath = {
    [P in keyof paths]: paths[P] extends {
        get: { responses: { 200: unknown } };
    }
        ? P
        : never;
}[keyof paths];

type GetOperation<P extends GetPath> = paths[P]["get"];

type QueryOf<P extends GetPath> =
    GetOperation<P> extends { parameters: { query?: infer Q } }
        ? NonNullable<Q>
        : never;

type PathParamsOf<P extends GetPath> =
    GetOperation<P> extends { parameters: { path: infer T } }
        ? T extends Record<string, string>
            ? T
            : never
        : never;

type ResponseOf<P extends GetPath> =
    GetOperation<P> extends {
        responses: { 200: { content: { "application/json": infer R } } };
    }
        ? R
        : never;

export const API_URL =
    import.meta.env.VITE_API_URL ?? "https://api.industrielldesign.no";

const forwardedCookie = createIsomorphicFn()
    .server(() => getRequestHeader("cookie"))
    .client(() => undefined);

function toSearchParams(query: Record<string, unknown>) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
        if (value === undefined || value === null) continue;
        for (const item of Array.isArray(value) ? value : [value]) {
            params.append(key, String(item));
        }
    }
    return params;
}

type GetOptions<P extends GetPath> = ([PathParamsOf<P>] extends [never]
    ? { params?: never }
    : { params: PathParamsOf<P> }) &
    ([QueryOf<P>] extends [never] ? { query?: never } : { query?: QueryOf<P> });

export class ApiError extends Error {
    constructor(
        readonly status: number,
        path: string,
        readonly apiMessage = "",
    ) {
        super(`${path} svarte ${status}`);
    }
}

function fillPath(path: string, params: Record<string, string> | undefined) {
    return path.replace(/\{(\w+)\}/g, (_, key: string) =>
        encodeURIComponent(params?.[key] ?? ""),
    );
}

export async function apiGet<P extends GetPath>(
    path: P,
    ...[options]: [PathParamsOf<P>] extends [never]
        ? [options?: GetOptions<P>]
        : [options: GetOptions<P>]
): Promise<ResponseOf<P>> {
    const url = new URL(fillPath(path, options?.params), API_URL);
    if (options?.query) url.search = toSearchParams(options.query).toString();
    const cookie = forwardedCookie();
    const response = await fetch(url, {
        credentials: "include",
        headers: {
            accept: "application/json",
            ...(cookie ? { cookie } : {}),
        },
    });
    if (!response.ok) {
        throw new ApiError(response.status, path);
    }
    return response.json() as Promise<ResponseOf<P>>;
}

type PostPath = {
    [P in keyof paths]: paths[P] extends {
        post: { requestBody?: { content: { "application/json": unknown } } };
    }
        ? P
        : never;
}[keyof paths];

type PostOperation<P extends PostPath> = paths[P]["post"];

type BodyOf<P extends PostPath> =
    PostOperation<P> extends {
        requestBody?: { content: { "application/json": infer B } };
    }
        ? B
        : never;

type PostResponseOf<P extends PostPath> =
    PostOperation<P> extends {
        responses: { 201: { content: { "application/json": infer R } } };
    }
        ? R
        : PostOperation<P> extends {
                responses: {
                    200: { content: { "application/json": infer R } };
                };
            }
          ? R
          : never;

export async function apiPost<P extends PostPath>(
    path: P,
    body: BodyOf<P>,
): Promise<PostResponseOf<P>> {
    const response = await fetch(new URL(path, API_URL), {
        method: "POST",
        credentials: "include",
        headers: {
            accept: "application/json",
            "content-type": "application/json",
        },
        body: JSON.stringify(body),
    });
    if (!response.ok) {
        throw new ApiError(response.status, path);
    }
    return response.json() as Promise<PostResponseOf<P>>;
}

export async function apiSend<T = unknown>(
    method: "POST" | "PATCH" | "DELETE",
    path: string,
    body?: unknown,
): Promise<T> {
    const response = await fetch(new URL(path, API_URL), {
        method,
        credentials: "include",
        headers: {
            accept: "application/json",
            "content-type": "application/json",
        },
        body: JSON.stringify(body ?? {}),
    });
    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
            message?: string;
        } | null;
        throw new ApiError(response.status, path, data?.message ?? "");
    }
    return response.json() as Promise<T>;
}
