import { createAuthClient } from "better-auth/react";
import type { AuthInstance } from "./index";
import {
    customSessionClient,
    usernameClient,
} from "better-auth/client/plugins";

export function createLeonardoAuthClient({ baseUrl }: { baseUrl: string }) {
    return createAuthClient({
        baseURL: baseUrl,
        plugins: [usernameClient(), customSessionClient<AuthInstance>()],
    });
}
