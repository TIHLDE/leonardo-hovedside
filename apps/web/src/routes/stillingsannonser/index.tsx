import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { JobItem } from "#/components/jobs/job-item";
import { LoadMore } from "#/components/site/load-more";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet } from "#/lib/api";
import { usePagedList } from "#/lib/use-paged-list";

type JobList = components["schemas"]["JobList"];

const PAGE_SIZE = 10;

export const Route = createFileRoute("/stillingsannonser/")({
    head: () => ({
        meta: [
            { title: "Stillingsannonser · Leonardo" },
            {
                name: "description",
                content:
                    "Stillingsannonser fra bedrifter som ser etter designere.",
            },
        ],
    }),
    loader: async () => {
        try {
            return {
                jobs: await apiGet("/api/jobs", {
                    query: { pageSize: PAGE_SIZE },
                }),
            };
        } catch {
            return { jobs: null };
        }
    },
    component: JobsPage,
});

function JobsPage() {
    const { jobs } = Route.useLoaderData();
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <PageHeading tone="blue">{"Stillings\u00ADannonser"}</PageHeading>
            <p className="mt-6 max-w-2xl text-lg md:text-xl">
                Her finner du stillinger fra bedrifter som ser etter nettopp deg
                som designer. Spørsmål kan rettes til bedriftskomiteen.
            </p>
            <div className="mt-12 md:mt-16">
                {jobs === null ? (
                    <p className="text-muted-foreground">
                        Vi fikk ikke hentet stillingsannonsene akkurat nå. Prøv
                        igjen om litt.
                    </p>
                ) : jobs.items.length === 0 ? (
                    <p className="text-muted-foreground">
                        Ingen ledige stillinger akkurat nå. Ta en titt senere.
                    </p>
                ) : (
                    <JobFeed key={jobs.items[0]?.id} first={jobs} />
                )}
            </div>
        </div>
    );
}

function JobFeed({ first }: { first: JobList }) {
    const { items, hasMore, status, loadMore } = usePagedList(first, (page) =>
        apiGet("/api/jobs", { query: { pageSize: PAGE_SIZE, page } }),
    );
    return (
        <>
            <ul className="flex max-w-4xl flex-col gap-6">
                {items.map((job) => (
                    <li key={job.id}>
                        <JobItem job={job} />
                    </li>
                ))}
            </ul>
            {hasMore ? <LoadMore onClick={loadMore} status={status} /> : null}
        </>
    );
}
