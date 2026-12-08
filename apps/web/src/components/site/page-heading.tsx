import { cn } from "@leonardo/ui/utils";

const TONES = {
    pink: "text-leo-pink-500 display-shadow-leo-pink-900",
    blue: "text-leo-blue-500 display-shadow-leo-blue-700",
    ink: "text-ink display-shadow-leo-pink-600",
} as const;

export function PageHeading({
    children,
    tone = "pink",
    className,
}: {
    children: string;
    tone?: keyof typeof TONES;
    className?: string;
}) {
    return (
        <h1
            className={cn(
                "text-3xl wrap-break-word hyphens-auto sm:text-4xl md:text-6xl",
                TONES[tone],
                className,
            )}
        >
            <span className="text-display">{children}</span>
        </h1>
    );
}
