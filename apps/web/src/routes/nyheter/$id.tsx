import { createFileRoute, notFound } from "@tanstack/react-router";
import { emptyRegistry, MarkdownView } from "@leonardo/ui/complex/markdown";
import { PageHeading } from "#/components/site/page-heading";
import { BackLink } from "#/components/site/back-link";
import { ApiError, apiGet } from "#/lib/api";
import { formatDateTime } from "#/lib/date";

export const Route = createFileRoute("/nyheter/$id")({
    loader: async ({ params }) => {
        try {
            return await apiGet("/api/news/{id}", {
                params: { id: params.id },
            });
        } catch (error) {
            if (error instanceof ApiError && error.status === 404) {
                throw notFound();
            }
            throw error;
        }
    },
    head: ({ loaderData }) => {
        if (!loaderData) return { meta: [{ title: "Nyheter · Leonardo" }] };
        return {
            meta: [
                { title: `${loaderData.title} · Leonardo` },
                { name: "description", content: loaderData.header },
                { property: "og:title", content: loaderData.title },
                { property: "og:description", content: loaderData.header },
                ...(loaderData.imageUrl
                    ? [{ property: "og:image", content: loaderData.imageUrl }]
                    : []),
            ],
        };
    },
    component: NewsArticlePage,
    notFoundComponent: NewsNotFound,
    errorComponent: NewsError,
});

function NewsArticlePage() {
    const news = Route.useLoaderData();
    return (
        <article className="mx-auto w-full max-w-360 px-4 pt-10 pb-30 md:px-18 md:pt-14">
            <BackLink to="/nyheter">Alle nyheter</BackLink>
            <div className="mt-8 flex max-w-4xl flex-col gap-8">
                <div className="flex flex-col gap-4">
                    <time
                        dateTime={news.createdAt}
                        className="text-lg tracking-nav text-muted-foreground italic"
                    >
                        {formatDateTime(news.createdAt)}
                    </time>
                    <PageHeading>{news.title}</PageHeading>
                </div>
                {news.imageUrl ? (
                    <div className="aspect-512/361 overflow-hidden border-2 border-ink bg-muted shadow-card-soft">
                        <img
                            src={news.imageUrl}
                            alt={news.imageAlt ?? ""}
                            width={1024}
                            height={722}
                            className="size-full object-cover"
                        />
                    </div>
                ) : null}
                <p className="text-xl italic md:text-2xl">{news.header}</p>
                {news.body.trim() ? (
                    <MarkdownView
                        registry={emptyRegistry}
                        source={news.body}
                        className="text-base"
                    />
                ) : null}
            </div>
        </article>
    );
}

function NewsNotFound() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <PageHeading>Fant ikke nyheten</PageHeading>
            <p className="mt-6 text-muted-foreground">
                Den kan være slettet eller arkivert.
            </p>
            <div className="mt-4">
                <BackLink to="/nyheter">Alle nyheter</BackLink>
            </div>
        </section>
    );
}

function NewsError() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <p className="text-lg">
                Vi fikk ikke hentet nyheten akkurat nå. Prøv igjen om litt.
            </p>
            <div className="mt-4">
                <BackLink to="/nyheter">Alle nyheter</BackLink>
            </div>
        </section>
    );
}
