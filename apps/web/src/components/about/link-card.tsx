import { Link, type LinkProps } from "@tanstack/react-router";
import { LogoArrow } from "#/components/site/logo-mark";

export function LinkCard({
    to,
    title,
    children,
}: {
    to: LinkProps["to"];
    title: string;
    children: string;
}) {
    return (
        <Link
            to={to}
            className="group flex h-full flex-col gap-3 border-2 border-ink bg-background p-6 transition-shadow hover:shadow-card-soft"
        >
            <span className="flex items-center justify-between gap-4 text-2xl font-bold italic">
                <span className="group-hover:underline">{title}</span>
                <LogoArrow className="size-6 shrink-0 text-leo-blue-500" />
            </span>
            <span className="text-base text-muted-foreground">{children}</span>
        </Link>
    );
}
