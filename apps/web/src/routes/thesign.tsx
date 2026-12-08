import { createFileRoute, Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet } from "#/lib/api";

type Issue = components["schemas"]["ToddelIssue"];

export const Route = createFileRoute("/thesign")({
    head: () => ({
        meta: [
            { title: "TheSign · Leonardo" },
            {
                name: "description",
                content:
                    "TheSign er linjeforeningsbladet til Leonardo. Les alle utgavene her.",
            },
        ],
    }),
    loader: async () => {
        try {
            return { issues: await apiGet("/api/toddel") };
        } catch {
            return { issues: null };
        }
    },
    component: TheSignPage,
});

function TheSignPage() {
    const { issues } = Route.useLoaderData();
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <PageHeading>TheSign</PageHeading>
            <p className="mt-6 max-w-2xl text-lg md:text-xl">
                TheSign er bladet vårt, laget av Redda. Har du sladder til neste
                utgave? Send det inn på{" "}
                <Link
                    to="/overhort"
                    className="underline underline-offset-4 hover:text-primary"
                >
                    Overhørt
                </Link>
                .
            </p>
            <div className="mt-12 md:mt-16">
                {issues === null ? (
                    <p className="text-muted-foreground">
                        Vi fikk ikke hentet utgavene akkurat nå. Prøv igjen om
                        litt.
                    </p>
                ) : issues.length === 0 ? (
                    <p className="text-muted-foreground">
                        Ingen utgaver er lagt ut ennå.
                    </p>
                ) : (
                    <ul className="grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4 lg:gap-x-8">
                        {issues.map((issue) => (
                            <li key={issue.edition}>
                                <IssueCover issue={issue} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}

function IssueCover({ issue }: { issue: Issue }) {
    return (
        <a
            href={issue.pdfUrl}
            target="_blank"
            rel="noreferrer"
            className="group flex flex-col gap-3"
        >
            <div className="grid aspect-210/297 place-items-center overflow-hidden border-2 border-ink bg-muted transition-shadow group-hover:shadow-card-soft">
                {issue.imageUrl ? (
                    <img
                        src={issue.imageUrl}
                        alt=""
                        width={420}
                        height={594}
                        loading="lazy"
                        className="size-full object-cover"
                    />
                ) : (
                    <span className="text-display px-3 text-center text-2xl text-leo-pink-500">
                        TheSign
                    </span>
                )}
            </div>
            <span className="text-lg tracking-nav italic group-hover:underline">
                {issue.title}
                <span className="sr-only"> (PDF, åpnes i ny fane)</span>
            </span>
        </a>
    );
}
