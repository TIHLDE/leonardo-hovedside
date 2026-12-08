import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { PageHeading } from "#/components/site/page-heading";
import { NewsItem } from "#/components/news/news-item";
import { LoadMore } from "#/components/site/load-more";
import { apiGet } from "#/lib/api";
import { usePagedList } from "#/lib/use-paged-list";

type NewsList = components["schemas"]["NewsList"];

const PAGE_SIZE = 8;

export const Route = createFileRoute("/nyheter/")({
    head: () => ({ meta: [{ title: "Nyheter · Leonardo" }] }),
    loader: async () => {
        try {
            return {
                news: await apiGet("/api/news", {
                    query: { pageSize: PAGE_SIZE },
                }),
            };
        } catch {
            return { news: null };
        }
    },
    component: NewsPage,
});

function NewsPage() {
    const { news } = Route.useLoaderData();
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <PageHeading>Nyheter</PageHeading>
            <div className="mt-12 md:mt-18">
                {news === null ? (
                    <p className="text-muted-foreground">
                        Vi fikk ikke hentet nyhetene akkurat nå. Prøv igjen om
                        litt.
                    </p>
                ) : news.items.length === 0 ? (
                    <p className="text-muted-foreground">Ingen nyheter ennå.</p>
                ) : (
                    <NewsFeed key={news.items[0]?.id} first={news} />
                )}
            </div>
        </div>
    );
}

function NewsFeed({ first }: { first: NewsList }) {
    const { items, hasMore, status, loadMore } = usePagedList(first, (page) =>
        apiGet("/api/news", { query: { pageSize: PAGE_SIZE, page } }),
    );
    return (
        <>
            <ul className="flex flex-col gap-14 md:gap-18">
                {items.map((item) => (
                    <li key={item.id}>
                        <NewsItem news={item} />
                    </li>
                ))}
            </ul>
            {hasMore ? <LoadMore onClick={loadMore} status={status} /> : null}
        </>
    );
}
