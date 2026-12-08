import { createFileRoute } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { GroupCard } from "#/components/about/group-card";
import { BackLink } from "#/components/site/back-link";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet } from "#/lib/api";

type Group = components["schemas"]["GroupWithMemberCount"];

const SECTIONS = [
    { type: "COMMITTEE", title: "Komitéer" },
    { type: "INTERESTGROUP", title: "Undergrupper" },
] as const;

export const Route = createFileRoute("/om-leonardo/komiteer")({
    head: () => ({
        meta: [
            { title: "Komitéer og undergrupper · Leonardo" },
            {
                name: "description",
                content:
                    "Komiteene og undergruppene i Leonardo, og hvem du kontakter.",
            },
        ],
    }),
    loader: async () => {
        try {
            return { groups: await apiGet("/api/groups") };
        } catch {
            return { groups: null };
        }
    },
    component: GroupsPage,
});

function byType(groups: Group[], type: string) {
    return groups.filter((group) => group.type.toUpperCase() === type);
}

function GroupsPage() {
    const { groups } = Route.useLoaderData();
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-10 pb-30 md:px-18 md:pt-14">
            <BackLink to="/om-leonardo">Om Leonardo</BackLink>
            <div className="mt-8 flex max-w-3xl flex-col gap-6">
                <PageHeading tone="blue">Komitéer og undergrupper</PageHeading>
                <p className="text-lg md:text-xl">
                    Komiteene lager alt fra Åretur og bedpres til fester,
                    filmkvelder, surfetur og fadderuke. Her blir du kjent med
                    folk fra hele linja.
                </p>
                <p className="text-lg">
                    I tillegg finnes det undergrupper. Savner du en gruppe, er
                    det bare å starte den. Tidligere har medlemmer startet både
                    strikkelag, band og kor.
                </p>
            </div>
            {groups === null ? (
                <p className="mt-12 text-muted-foreground">
                    Vi fikk ikke hentet gruppene akkurat nå. Prøv igjen om litt.
                </p>
            ) : (
                SECTIONS.map((section) => {
                    const items = byType(groups, section.type);
                    if (items.length === 0) return null;
                    return (
                        <section
                            key={section.type}
                            aria-labelledby={section.type}
                            className="mt-14"
                        >
                            <h2
                                id={section.type}
                                className="text-display text-3xl text-leo-blue-500 display-shadow-leo-blue-700"
                            >
                                {section.title}
                            </h2>
                            <ul className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
                                {items.map((group) => (
                                    <li key={group.slug}>
                                        <GroupCard group={group} />
                                    </li>
                                ))}
                            </ul>
                        </section>
                    );
                })
            )}
        </div>
    );
}
