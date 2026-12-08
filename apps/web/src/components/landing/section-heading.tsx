import { Link, type LinkProps } from "@tanstack/react-router";
import { cn } from "@leonardo/ui/utils";

export function SectionHeading({
    to,
    children,
    className,
}: {
    to: LinkProps["to"];
    children: string;
    className?: string;
}) {
    return (
        <h2 className={cn("text-4xl md:text-6xl", className)}>
            <Link
                to={to}
                className="text-display underline-offset-8 hover:underline"
            >
                {children}
            </Link>
        </h2>
    );
}
