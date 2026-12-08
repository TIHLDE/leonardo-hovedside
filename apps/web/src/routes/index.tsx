import { createFileRoute } from "@tanstack/react-router";
import { EventsSection } from "#/components/landing/events-section";
import { Hero } from "#/components/landing/hero";
import { NewsSection } from "#/components/landing/news-section";
import { OverhortSection } from "#/components/landing/overhort-section";
import { SponsorStrip } from "#/components/landing/sponsor-strip";
import { apiGet } from "#/lib/api";
import { LANDING_EVENT_COUNT, pickLandingEvents } from "#/lib/landing-events";

export const Route = createFileRoute("/")({
    head: () => ({ meta: [{ title: "Leonardo" }] }),
    loader: async () => {
        const [upcoming, past, news] = await Promise.allSettled([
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
        };
    },
    component: Landing,
});

function Landing() {
    const { events, latestNews } = Route.useLoaderData();
    return (
        <>
            <Hero />
            <SponsorStrip />
            <EventsSection events={events} />
            <NewsSection latest={latestNews} />
            <OverhortSection />
        </>
    );
}
