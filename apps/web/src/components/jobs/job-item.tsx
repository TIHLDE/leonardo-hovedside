import { Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { CompanyLogo } from "#/components/jobs/company-logo";
import { jobClassRange, jobDeadline, jobTypeLabel } from "#/lib/job";

type JobListItem = components["schemas"]["JobListItem"];

export function JobItem({ job }: { job: JobListItem }) {
    return (
        <Link
            to="/stillingsannonser/$id"
            params={{ id: job.id }}
            className="group flex gap-5 border-2 border-ink bg-background p-4 transition-shadow hover:shadow-card-soft md:gap-8 md:p-6"
        >
            <CompanyLogo
                src={job.imageUrl}
                alt={job.imageAlt}
                company={job.company}
                className="size-20 md:size-28"
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <p className="text-sm font-bold tracking-nav uppercase">
                    {job.company}
                </p>
                <h2 className="text-xl font-bold wrap-break-word italic group-hover:underline md:text-2xl">
                    {job.title}
                </h2>
                <p className="flex flex-wrap gap-x-4 gap-y-1 text-base text-muted-foreground">
                    <span>{jobTypeLabel(job.jobType)}</span>
                    <span>{job.location}</span>
                    <span>{jobClassRange(job.classStart, job.classEnd)}</span>
                    <span>Frist: {jobDeadline(job)}</span>
                </p>
            </div>
        </Link>
    );
}
