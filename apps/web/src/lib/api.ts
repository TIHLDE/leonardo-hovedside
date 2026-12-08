import type { paths } from "@leonardo/sdk";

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

type ResponseOf<P extends GetPath> =
    GetOperation<P> extends {
        responses: { 200: { content: { "application/json": infer R } } };
    }
        ? R
        : never;

export const API_URL =
    import.meta.env.VITE_API_URL ?? "https://api.industrielldesign.no";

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

export async function apiGet<P extends GetPath>(
    path: P,
    query?: QueryOf<P>,
): Promise<ResponseOf<P>> {
    const url = new URL(path, API_URL);
    if (query) url.search = toSearchParams(query).toString();
    const response = await fetch(url, {
        credentials: "include",
        headers: { accept: "application/json" },
    });
    if (!response.ok) {
        throw new Error(`${path} svarte ${response.status}`);
    }
    return response.json() as Promise<ResponseOf<P>>;
}
