import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { Quote } from "#/components/overhort/quote";
import { SubmitForm } from "#/components/overhort/submit-form";
import { LoadMore } from "#/components/site/load-more";
import { apiGet } from "#/lib/api";
import { usePagedList } from "#/lib/use-paged-list";

type OverheardList = components["schemas"]["OverheardList"];

const PAGE_SIZE = 12;

export const Route = createFileRoute("/overhort")({
    head: () => ({ meta: [{ title: "Overhørt · Leonardo" }] }),
    loader: async () => {
        try {
            return {
                quotes: await apiGet("/api/overheard", {
                    query: { pageSize: PAGE_SIZE },
                }),
            };
        } catch {
            return { quotes: null };
        }
    },
    component: OverhortPage,
});

function OverhortPage() {
    const { quotes } = Route.useLoaderData();
    return (
        <>
            <div className="mx-auto flex w-full max-w-360 flex-col gap-12 px-4 pt-16 pb-24 md:px-18 md:pt-19 lg:flex-row lg:items-start lg:justify-between lg:gap-20">
                <div className="flex max-w-170 flex-col gap-8 lg:flex-1">
                    <h1 className="text-4xl text-ink md:text-6xl">
                        <span className="text-display display-shadow-leo-pink-600">
                            Overhørt
                        </span>
                    </h1>
                    <p className="text-xl md:text-2xl">
                        Hørt noe morsomt på verkstedet, i forelesning eller på
                        hytta? Send det inn. Du er anonym.
                    </p>
                    <SubmitForm />
                </div>
                <img
                    src="/figma/mona-lisa.webp"
                    alt="Mona Lisa"
                    width={390}
                    height={582}
                    className="mx-auto aspect-390/582 w-72 rounded-portrait border-2 border-ink/65 object-cover shadow-card-soft md:w-97.5 lg:mx-0 lg:mt-37 lg:mr-18 lg:shrink-0"
                />
            </div>
            <section
                aria-labelledby="sitater"
                className="graph-paper border-t-2 border-ink"
            >
                <div className="mx-auto max-w-360 px-4 py-20 md:px-18">
                    <h2 id="sitater" className="font-mono text-2xl font-bold">
                        SITATER
                    </h2>
                    <div className="mt-10">
                        {quotes === null ? (
                            <p className="bg-background p-4">
                                Vi fikk ikke hentet sitatene akkurat nå. Prøv
                                igjen om litt.
                            </p>
                        ) : quotes.items.length === 0 ? (
                            <p className="bg-background p-4">
                                Ingen sitater ennå. Bli den første!
                            </p>
                        ) : (
                            <Quotes key={quotes.items[0]?.id} first={quotes} />
                        )}
                    </div>
                </div>
            </section>
        </>
    );
}

function Quotes({ first }: { first: OverheardList }) {
    const { items, hasMore, status, loadMore } = usePagedList(first, (page) =>
        apiGet("/api/overheard", { query: { pageSize: PAGE_SIZE, page } }),
    );
    return (
        <>
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                {items.map((quote) => (
                    <li
                        key={quote.id}
                        className="border-2 border-ink bg-background p-6"
                    >
                        <Quote quote={quote} className="text-base" />
                    </li>
                ))}
            </ul>
            {hasMore ? <LoadMore onClick={loadMore} status={status} /> : null}
        </>
    );
}
