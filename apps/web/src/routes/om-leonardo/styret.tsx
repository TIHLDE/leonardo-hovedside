import { createFileRoute } from "@tanstack/react-router";
import { PositionCard } from "#/components/about/position-card";
import { BackLink } from "#/components/site/back-link";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet } from "#/lib/api";
import { BOARD_GROUP_SLUG } from "#/lib/org";

export const Route = createFileRoute("/om-leonardo/styret")({
    head: () => ({
        meta: [
            { title: "Styret · Leonardo" },
            {
                name: "description",
                content:
                    "Styret i Leonardo: hvem som sitter i hvilket verv, og hvem du kontakter om hva.",
            },
        ],
    }),
    loader: async () => {
        try {
            return {
                positions: await apiGet(
                    "/api/groups/{groupSlug}/positions/public",
                    {
                        params: { groupSlug: BOARD_GROUP_SLUG },
                    },
                ),
            };
        } catch {
            return { positions: null };
        }
    },
    component: BoardPage,
});

function BoardPage() {
    const { positions } = Route.useLoaderData();
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-10 pb-30 md:px-18 md:pt-14">
            <BackLink to="/om-leonardo">Om Leonardo</BackLink>
            <div className="mt-8 flex max-w-3xl flex-col gap-6">
                <PageHeading tone="blue">Styret</PageHeading>
                <p className="text-lg md:text-xl">
                    Styret har ansvaret for den daglige driften av Leonardo. Er
                    det noe du lurer på, send en e-post til den som har vervet.
                </p>
            </div>
            <div className="mt-12">
                {positions === null ? (
                    <p className="text-muted-foreground">
                        Vi fikk ikke hentet styret akkurat nå. Prøv igjen om
                        litt.
                    </p>
                ) : positions.length === 0 ? (
                    <p className="text-muted-foreground">
                        Styret er ikke lagt inn ennå.
                    </p>
                ) : (
                    <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                        {positions.map((position) => (
                            <li key={position.id}>
                                <PositionCard position={position} />
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
