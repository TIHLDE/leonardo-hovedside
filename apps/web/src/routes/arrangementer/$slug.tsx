import { createFileRoute, notFound } from "@tanstack/react-router";
import { emptyRegistry, MarkdownView } from "@leonardo/ui/complex/markdown";
import { FactList } from "#/components/site/fact-list";
import { PageHeading } from "#/components/site/page-heading";
import { BackLink } from "#/components/site/back-link";
import { RegistrationInfo } from "#/components/events/registration-info";
import { ApiError, apiGet } from "#/lib/api";
import { formatEventTime } from "#/lib/date";
import { registrationState } from "#/lib/registration";

export const Route = createFileRoute("/arrangementer/$slug")({
    loader: async ({ params }) => {
        try {
            return await apiGet("/api/event/{eventId}", {
                params: { eventId: params.slug },
            });
        } catch (error) {
            if (error instanceof ApiError && error.status === 404) {
                throw notFound();
            }
            throw error;
        }
    },
    head: ({ loaderData }) => {
        if (!loaderData)
            return { meta: [{ title: "Arrangementer · Leonardo" }] };
        return {
            meta: [
                { title: `${loaderData.title} · Leonardo` },
                { property: "og:title", content: loaderData.title },
                ...(loaderData.image
                    ? [{ property: "og:image", content: loaderData.image }]
                    : []),
            ],
        };
    },
    component: EventPage,
    notFoundComponent: EventNotFound,
    errorComponent: EventError,
});

function EventPage() {
    const event = Route.useLoaderData();
    const details = [
        {
            label: "Når",
            value: formatEventTime(event.startTime, event.endTime),
        },
        { label: "Hvor", value: event.location },
        { label: "Arrangør", value: event.organizer?.name },
        { label: "Type", value: event.category.label },
        {
            label: "Plasser",
            value:
                event.requiresSigningUp && event.capacity !== null
                    ? `${event.registeredCount} av ${event.capacity} påmeldt`
                    : null,
        },
        {
            label: "Pris",
            value: event.payInfo ? `${event.payInfo.price} kr` : null,
        },
    ].filter((row): row is { label: string; value: string } => !!row.value);

    return (
        <article className="mx-auto w-full max-w-360 px-4 pt-10 pb-30 md:px-18 md:pt-14">
            <BackLink to="/arrangementer">Alle arrangementer</BackLink>
            <div className="mt-8 flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-18">
                <div className="aspect-349/496 overflow-hidden border-2 border-ink bg-muted shadow-card lg:w-109 lg:shrink-0">
                    {event.image ? (
                        <img
                            src={event.image}
                            alt={event.imageAlt ?? ""}
                            width={436}
                            height={617}
                            className="size-full object-cover"
                        />
                    ) : null}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-8">
                    <PageHeading tone="blue">{event.title}</PageHeading>
                    <FactList facts={details} />
                    <RegistrationInfo state={registrationState(event)} />
                    {event.description.trim() ? (
                        <MarkdownView
                            registry={emptyRegistry}
                            source={event.description}
                            className="text-base"
                        />
                    ) : null}
                </div>
            </div>
        </article>
    );
}

function EventNotFound() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <PageHeading>Fant ikke arrangementet</PageHeading>
            <p className="mt-6 text-muted-foreground">
                Det kan være slettet, eller bare for medlemmer. Er du medlem,
                logg inn og prøv igjen.
            </p>
            <div className="mt-4">
                <BackLink to="/arrangementer">Alle arrangementer</BackLink>
            </div>
        </section>
    );
}

function EventError() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <p className="text-lg">
                Vi fikk ikke hentet arrangementet akkurat nå. Prøv igjen om
                litt.
            </p>
            <div className="mt-4">
                <BackLink to="/arrangementer">Alle arrangementer</BackLink>
            </div>
        </section>
    );
}
