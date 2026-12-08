import { Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { EventCard } from "#/components/events/event-card";
import { SectionHeading } from "./section-heading";

type EventListItem = components["schemas"]["EventListItem"];

export function EventsSection({ events }: { events: EventListItem[] | null }) {
    return (
        <section aria-label="Arrangementer" className="pt-29 pb-26">
            <div className="px-4 md:px-10.5">
                <SectionHeading
                    to="/arrangementer"
                    className="text-leo-blue-500 display-shadow-leo-blue-700"
                >
                    Arrangementer
                </SectionHeading>
            </div>
            {events === null ? (
                <p className="mt-10 px-4 text-muted-foreground md:px-19.5">
                    Vi fikk ikke hentet arrangementene akkurat nå. Prøv igjen om
                    litt.
                </p>
            ) : events.length === 0 ? (
                <p className="mt-10 px-4 text-muted-foreground md:px-19.5">
                    Ingen arrangementer ennå.
                </p>
            ) : (
                <ul className="mt-10 flex snap-x snap-mandatory scroll-px-4 items-center gap-10.5 overflow-x-auto px-4 pt-5 pb-10 md:scroll-px-19.5 md:px-19.5">
                    {events.map((event) => (
                        <li key={event.id} className="snap-start">
                            <EventCard
                                event={event}
                                raised
                                className="w-72 shrink-0 md:w-87.25"
                            />
                        </li>
                    ))}
                    <li className="shrink-0 px-12">
                        <Link
                            to="/arrangementer"
                            className="text-2xl font-bold tracking-nav whitespace-nowrap italic underline"
                        >
                            Se mer
                        </Link>
                    </li>
                </ul>
            )}
        </section>
    );
}
