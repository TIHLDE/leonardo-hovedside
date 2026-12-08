import { createFileRoute, notFound } from "@tanstack/react-router";
import { emptyRegistry, MarkdownView } from "@leonardo/ui/complex/markdown";
import { CompanyLogo } from "#/components/jobs/company-logo";
import { ctaClass } from "#/components/site/cta";
import { BackLink } from "#/components/site/back-link";
import { FactList } from "#/components/site/fact-list";
import { PageHeading } from "#/components/site/page-heading";
import { ApiError, apiGet } from "#/lib/api";
import { jobClassRange, jobDeadline, jobTypeLabel } from "#/lib/job";

export const Route = createFileRoute("/stillingsannonser/$id")({
    loader: async ({ params }) => {
        try {
            return await apiGet("/api/jobs/{id}", {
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
        if (!loaderData)
            return { meta: [{ title: "Stillingsannonser · Leonardo" }] };
        const title = `${loaderData.title} – ${loaderData.company}`;
        return {
            meta: [
                { title: `${title} · Leonardo` },
                { name: "description", content: loaderData.ingress },
                { property: "og:title", content: title },
                { property: "og:description", content: loaderData.ingress },
            ],
        };
    },
    component: JobPage,
    notFoundComponent: JobNotFound,
    errorComponent: JobError,
});

function JobPage() {
    const job = Route.useLoaderData();
    const facts = [
        { label: "Bedrift", value: job.company },
        { label: "Sted", value: job.location },
        { label: "Frist", value: jobDeadline(job) },
        { label: "Type", value: jobTypeLabel(job.jobType) },
        { label: "For", value: jobClassRange(job.classStart, job.classEnd) },
        { label: "E-post", value: job.email },
    ].filter((fact): fact is { label: string; value: string } => !!fact.value);

    return (
        <article className="mx-auto w-full max-w-360 px-4 pt-10 pb-30 md:px-18 md:pt-14">
            <BackLink to="/stillingsannonser">Alle stillingsannonser</BackLink>
            <div className="mt-8 flex max-w-4xl flex-col gap-8">
                <div className="flex items-center gap-6">
                    <CompanyLogo
                        src={job.imageUrl}
                        alt={job.imageAlt}
                        company={job.company}
                        className="size-24 md:size-32"
                    />
                    <p className="text-lg font-bold tracking-nav uppercase">
                        {job.company}
                    </p>
                </div>
                <PageHeading tone="blue">{job.title}</PageHeading>
                {job.expired ? (
                    <p className="border-2 border-ink bg-muted px-4 py-3 text-lg">
                        Fristen for denne stillingen har gått ut.
                    </p>
                ) : null}
                <FactList facts={facts} />
                {job.link && !job.expired ? (
                    <a
                        href={job.link}
                        target="_blank"
                        rel="noreferrer"
                        className={ctaClass}
                    >
                        Søk på stillingen
                    </a>
                ) : null}
                {job.ingress.trim() ? (
                    <p className="text-xl italic md:text-2xl">{job.ingress}</p>
                ) : null}
                {job.body.trim() ? (
                    <MarkdownView
                        registry={emptyRegistry}
                        source={job.body}
                        className="text-base"
                    />
                ) : null}
            </div>
        </article>
    );
}

function JobNotFound() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <PageHeading tone="blue">Fant ikke stillingen</PageHeading>
            <p className="mt-6 text-muted-foreground">
                Den kan være fjernet av bedriften.
            </p>
            <div className="mt-4">
                <BackLink to="/stillingsannonser">
                    Alle stillingsannonser
                </BackLink>
            </div>
        </section>
    );
}

function JobError() {
    return (
        <section className="mx-auto w-full max-w-324 px-4 py-24 md:px-18">
            <p className="text-lg">
                Vi fikk ikke hentet stillingen akkurat nå. Prøv igjen om litt.
            </p>
            <div className="mt-4">
                <BackLink to="/stillingsannonser">
                    Alle stillingsannonser
                </BackLink>
            </div>
        </section>
    );
}
