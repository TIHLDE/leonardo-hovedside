import { Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { cn } from "@leonardo/ui/utils";
import { formatShortDate } from "#/lib/date";

type EventListItem = components["schemas"]["EventListItem"];

export function EventCard({
    event,
    raised = false,
    className,
}: {
    event: EventListItem;
    raised?: boolean;
    className?: string;
}) {
    return (
        <Link
            to="/arrangementer/$slug"
            params={{ slug: event.slug }}
            className={cn("group flex flex-col gap-2", className)}
        >
            <div
                className={cn(
                    "aspect-349/496 overflow-hidden border-2 border-ink bg-muted",
                    raised && "shadow-card",
                )}
            >
                {event.image ? (
                    <img
                        src={event.image}
                        alt={event.imageAlt ?? ""}
                        width={436}
                        height={617}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-103"
                    />
                ) : null}
            </div>
            <div className="flex items-baseline justify-between gap-4 text-xl tracking-nav italic md:text-2xl">
                <span className="truncate group-hover:underline">
                    {event.title}
                </span>
                <time dateTime={event.startTime} className="shrink-0">
                    {formatShortDate(event.startTime)}
                </time>
            </div>
        </Link>
    );
}
