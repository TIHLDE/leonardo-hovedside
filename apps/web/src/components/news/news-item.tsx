import { Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { formatShortDate } from "#/lib/date";

type NewsListItem = components["schemas"]["NewsListItem"];

export function NewsItem({ news }: { news: NewsListItem }) {
    return (
        <Link
            to="/nyheter/$id"
            params={{ id: news.id }}
            className="group flex flex-col gap-5 md:flex-row md:gap-10"
        >
            <div className="aspect-512/361 overflow-hidden border-2 border-ink bg-muted md:w-80 md:shrink-0 lg:w-128">
                {news.imageUrl ? (
                    <img
                        src={news.imageUrl}
                        alt={news.imageAlt ?? ""}
                        width={512}
                        height={361}
                        loading="lazy"
                        className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-103"
                    />
                ) : null}
            </div>
            <div className="flex min-w-0 flex-col gap-3 md:pt-2">
                <time
                    dateTime={news.createdAt}
                    className="text-lg tracking-nav text-muted-foreground italic"
                >
                    {formatShortDate(news.createdAt)}
                </time>
                <h2 className="text-2xl font-bold wrap-break-word italic group-hover:underline md:text-3xl">
                    {news.title}
                </h2>
                <p className="line-clamp-4 text-lg">{news.header}</p>
            </div>
        </Link>
    );
}
