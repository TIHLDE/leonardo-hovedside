import type { components } from "@leonardo/sdk";
import { EventCard } from "./event-card";

type EventListItem = components["schemas"]["EventListItem"];

export function EventGrid({ events }: { events: EventListItem[] }) {
    return (
        <ul className="grid grid-cols-1 gap-x-3.5 gap-y-14 sm:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
                <li key={event.id}>
                    <EventCard event={event} />
                </li>
            ))}
        </ul>
    );
}
