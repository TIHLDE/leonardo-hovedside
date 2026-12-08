import { createFileRoute } from "@tanstack/react-router";
import { EventsSection } from "#/components/landing/events-section";
import { Hero } from "#/components/landing/hero";
import { NewsSection } from "#/components/landing/news-section";
import {
    LANDING_QUOTE_COUNT,
    OverhortSection,
} from "#/components/landing/overhort-section";
import { SponsorStrip } from "#/components/landing/sponsor-strip";
import { apiGet } from "#/lib/api";
import { LANDING_EVENT_COUNT, pickLandingEvents } from "#/lib/landing-events";

export const Route = createFileRoute("/")({
    head: () => ({ meta: [{ title: "Leonardo" }] }),
    loader: async () => {
        const [upcoming, past, news, quotes] = await Promise.allSettled([
            apiGet("/api/event", {
                query: {
                    expired: false,
                    ordering: "oldest",
                    pageSize: LANDING_EVENT_COUNT,
                },
            }),
            apiGet("/api/event", {
                query: {
                    expired: true,
                    ordering: "newest",
                    pageSize: LANDING_EVENT_COUNT,
                },
            }),
            apiGet("/api/news", { query: { pageSize: 1 } }),
            apiGet("/api/overheard", {
                query: { pageSize: LANDING_QUOTE_COUNT },
            }),
        ]);
        return {
            events:
                upcoming.status === "fulfilled" && past.status === "fulfilled"
                    ? pickLandingEvents(upcoming.value.items, past.value.items)
                    : null,
            latestNews:
                news.status === "fulfilled"
                    ? (news.value.items[0] ?? null)
                    : undefined,
            quotes: quotes.status === "fulfilled" ? quotes.value.items : [],
        };
    },
    component: Landing,
});

function Landing() {
    const { events, latestNews, quotes } = Route.useLoaderData();
    return (
        <>
            <Hero />
            <SponsorStrip />
            <EventsSection events={events} />
            <NewsSection latest={latestNews} />
            <OverhortSection quotes={quotes} />
        </>
    );
}
