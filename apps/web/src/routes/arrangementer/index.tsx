import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { EventGrid } from "#/components/events/event-grid";
import { PageBanner } from "#/components/events/page-banner";
import { LoadMore } from "#/components/site/load-more";
import { apiGet } from "#/lib/api";
import { usePagedList } from "#/lib/use-paged-list";

type EventList = components["schemas"]["EventList"];

const PAST_PAGE_SIZE = 6;

export const Route = createFileRoute("/arrangementer/")({
    head: () => ({ meta: [{ title: "Arrangementer · Leonardo" }] }),
    loader: async () => {
        const [upcoming, past] = await Promise.allSettled([
            apiGet("/api/event", {
                query: { expired: false, ordering: "oldest", pageSize: 100 },
            }),
            apiGet("/api/event", {
                query: {
                    expired: true,
                    ordering: "newest",
                    pageSize: PAST_PAGE_SIZE,
                },
            }),
        ]);
        return {
            upcoming: upcoming.status === "fulfilled" ? upcoming.value : null,
            past: past.status === "fulfilled" ? past.value : null,
        };
    },
    component: EventsPage,
});

function EventsPage() {
    const { upcoming, past } = Route.useLoaderData();
    return (
        <>
            <PageBanner title="Arrangementer" />
            <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-13 md:pt-27.5">
                <section aria-labelledby="kommende">
                    <h2
                        id="kommende"
                        className="text-3xl tracking-nav uppercase md:px-5"
                    >
                        Kommende
                    </h2>
                    <div className="mt-10 md:mt-18">
                        {upcoming === null ? (
                            <LoadError />
                        ) : upcoming.items.length === 0 ? (
                            <Empty>
                                Ingen kommende arrangementer akkurat nå.
                            </Empty>
                        ) : (
                            <EventGrid events={upcoming.items} />
                        )}
                    </div>
                </section>
                <section aria-labelledby="tidligere" className="mt-20 md:mt-26">
                    <h2
                        id="tidligere"
                        className="text-2xl tracking-nav uppercase md:px-5"
                    >
                        Tidligere
                    </h2>
                    <div className="mt-8 md:mt-11">
                        {past === null ? (
                            <LoadError />
                        ) : past.items.length === 0 ? (
                            <Empty>Ingen tidligere arrangementer ennå.</Empty>
                        ) : (
                            <PastEvents key={past.items[0]?.id} first={past} />
                        )}
                    </div>
                </section>
            </div>
        </>
    );
}

function PastEvents({ first }: { first: EventList }) {
    const { items, hasMore, status, loadMore } = usePagedList(first, (page) =>
        apiGet("/api/event", {
            query: {
                expired: true,
                ordering: "newest",
                pageSize: PAST_PAGE_SIZE,
                page,
            },
        }),
    );
    return (
        <>
            <EventGrid events={items} />
            {hasMore ? <LoadMore onClick={loadMore} status={status} /> : null}
        </>
    );
}

function LoadError() {
    return (
        <p className="text-muted-foreground md:px-5">
            Vi fikk ikke hentet arrangementene akkurat nå. Prøv igjen om litt.
        </p>
    );
}

function Empty({ children }: { children: string }) {
    return <p className="text-muted-foreground md:px-5">{children}</p>;
}
