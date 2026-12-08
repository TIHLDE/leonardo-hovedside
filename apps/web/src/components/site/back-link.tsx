import { Link, type LinkProps } from "@tanstack/react-router";

export function BackLink({
    to,
    children,
}: {
    to: LinkProps["to"];
    children: string;
}) {
    return (
        <Link
            to={to}
            className="text-lg tracking-nav italic underline-offset-4 hover:underline"
        >
            ← {children}
        </Link>
    );
}
