import {
    HeadContent,
    Outlet,
    Scripts,
    createRootRoute,
} from "@tanstack/react-router";
import type { ReactNode } from "react";
import { SessionProvider } from "#/components/auth/session-provider";
import { SiteFooter } from "#/components/site/site-footer";
import { SiteHeader } from "#/components/site/site-header";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
    head: () => ({
        meta: [
            { charSet: "utf-8" },
            {
                name: "viewport",
                content: "width=device-width, initial-scale=1",
            },
            { title: "Leonardo" },
            { name: "theme-color", content: "#007994" },
        ],
        links: [
            { rel: "stylesheet", href: appCss },
            { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
        ],
    }),
    shellComponent: RootDocument,
    component: Layout,
});

function Layout() {
    return (
        <SessionProvider>
            <div className="flex min-h-dvh flex-col">
                <SiteHeader />
                <main className="flex-1">
                    <Outlet />
                </main>
                <SiteFooter />
            </div>
        </SessionProvider>
    );
}

function RootDocument({ children }: { children: ReactNode }) {
    return (
        <html lang="nb">
            <head>
                <HeadContent />
            </head>
            <body>
                {children}
                <Scripts />
            </body>
        </html>
    );
}
