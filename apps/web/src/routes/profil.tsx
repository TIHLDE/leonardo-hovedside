import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { useSession } from "#/components/auth/session-provider";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet } from "#/lib/api";
import { initials, signOut } from "#/lib/auth";
import { formatEventTime } from "#/lib/date";
import { hasAnyPermission } from "#/lib/permissions";

type Upcoming = Awaited<
    ReturnType<typeof apiGet<"/api/event/my-upcoming-registrations">>
>;

const STATUS_LABEL: Record<string, string> = {
    registered: "Påmeldt",
    waitlisted: "På venteliste",
    pending: "Venter på bekreftelse",
};

export const Route = createFileRoute("/profil")({
    head: () => ({
        meta: [
            { title: "Min profil · Leonardo" },
            { name: "robots", content: "noindex" },
        ],
    }),
    component: ProfilePage,
});

function UpcomingRegistrations() {
    const [items, setItems] = useState<Upcoming | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        apiGet("/api/event/my-upcoming-registrations")
            .then(setItems)
            .catch(() => setFailed(true));
    }, []);

    if (failed) {
        return <p>Fikk ikke hentet påmeldingene dine. Last siden på nytt.</p>;
    }
    if (!items) return <p className="text-muted-foreground">Henter …</p>;
    if (items.length === 0) {
        return (
            <p>
                Du er ikke påmeldt noe ennå.{" "}
                <Link
                    to="/arrangementer"
                    className="text-link underline underline-offset-4 hover:text-primary"
                >
                    Se arrangementer
                </Link>
            </p>
        );
    }
    return (
        <ul className="flex flex-col divide-y-2 divide-ink border-2 border-ink">
            {items.map((item) => (
                <li key={item.eventId}>
                    <Link
                        to="/arrangementer/$slug"
                        params={{ slug: item.slug }}
                        className="flex flex-col gap-1 p-4 hover:bg-secondary sm:flex-row sm:items-center sm:justify-between sm:gap-6"
                    >
                        <span className="flex flex-col">
                            <span className="text-lg font-bold">
                                {item.title}
                            </span>
                            <span className="text-sm">
                                {formatEventTime(item.startTime, item.endTime)}
                            </span>
                        </span>
                        <span className="text-sm font-bold uppercase">
                            {STATUS_LABEL[item.status] ?? item.status}
                            {item.status === "waitlisted" &&
                            item.waitlistPosition
                                ? ` (nr. ${item.waitlistPosition})`
                                : null}
                        </span>
                    </Link>
                </li>
            ))}
        </ul>
    );
}

function ProfilePage() {
    const { status, session, refresh } = useSession();
    const router = useRouter();
    const [signingOut, setSigningOut] = useState(false);

    useEffect(() => {
        if (status === "anonymous") {
            void router.navigate({
                to: "/login",
                search: { neste: "/profil" },
                replace: true,
            });
        }
    }, [status, router]);

    if (status !== "signed-in") {
        return (
            <div className="mx-auto w-full max-w-360 px-4 py-24 md:px-18">
                <p className="text-muted-foreground">Henter profilen …</p>
            </div>
        );
    }

    const { user } = session;

    async function handleSignOut() {
        setSigningOut(true);
        try {
            await signOut();
        } finally {
            await router.navigate({ to: "/" });
            await refresh();
        }
    }

    return (
        <div className="mx-auto flex w-full max-w-360 flex-col gap-12 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
                <div className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-full border-2 border-ink bg-leo-pink-500 text-3xl font-bold">
                    {user.image ? (
                        <img
                            src={user.image}
                            alt=""
                            width={96}
                            height={96}
                            className="size-full object-cover"
                        />
                    ) : (
                        initials(user.name)
                    )}
                </div>
                <div className="flex min-w-0 flex-col gap-2">
                    <PageHeading tone="blue">{user.name}</PageHeading>
                    <p className="text-lg wrap-break-word">{user.email}</p>
                </div>
            </div>

            <section className="flex flex-col gap-4">
                <h2 className="text-2xl font-bold italic">Mine påmeldinger</h2>
                <UpcomingRegistrations />
            </section>

            {session.groups.length > 0 ? (
                <section className="flex flex-col gap-4">
                    <h2 className="text-2xl font-bold italic">
                        Grupper og kull
                    </h2>
                    <ul className="flex flex-wrap gap-2">
                        {session.groups.map((group) => (
                            <li
                                key={group.slug}
                                className="rounded-pill border-2 border-ink px-4 py-1 font-bold"
                            >
                                {group.name}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            {hasAnyPermission(session.permissions, [
                "overheard:view",
                "overheard:manage",
            ]) ? (
                <section className="flex flex-col gap-4">
                    <h2 className="text-2xl font-bold italic">For styret</h2>
                    <Link
                        to="/overhort/godkjenning"
                        className="self-start text-lg text-link underline underline-offset-4 hover:text-primary"
                    >
                        Godkjenn sitater til Overhørt
                    </Link>
                </section>
            ) : null}

            <div>
                <Button
                    type="button"
                    variant="outline"
                    onClick={handleSignOut}
                    disabled={signingOut}
                    className="h-12 rounded-pill border-2 border-ink px-8 text-lg font-bold tracking-nav italic"
                >
                    {signingOut ? "Logger ut …" : "Logg ut"}
                </Button>
            </div>
        </div>
    );
}
