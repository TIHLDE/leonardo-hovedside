import type { components } from "@leonardo/sdk";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useCallback, useEffect, useId, useState } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { useSession } from "#/components/auth/session-provider";
import { LoadMore } from "#/components/site/load-more";
import { PageHeading } from "#/components/site/page-heading";
import { apiGet, apiSend } from "#/lib/api";
import { formatDateTime } from "#/lib/date";
import { hasAnyPermission } from "#/lib/permissions";

type Item = components["schemas"]["OverheardReviewItem"];
type Status = Item["status"];

const PAGE_SIZE = 20;

const TABS: { status: Status; label: string; empty: string }[] = [
    {
        status: "pending",
        label: "Venter",
        empty: "Ingen sitater venter på godkjenning.",
    },
    { status: "approved", label: "Godkjent", empty: "Ingen godkjente ennå." },
    { status: "rejected", label: "Avvist", empty: "Ingen avviste sitater." },
];

const pillClass = "h-10 rounded-pill px-5 font-bold";

export const Route = createFileRoute("/overhort_/godkjenning")({
    head: () => ({
        meta: [
            { title: "Godkjenn Overhørt · Leonardo" },
            { name: "robots", content: "noindex" },
        ],
    }),
    component: ReviewPage,
});

function ReviewItem({
    item,
    canUpdate,
    canDelete,
    onChanged,
}: {
    item: Item;
    canUpdate: boolean;
    canDelete: boolean;
    onChanged: (id: string) => void;
}) {
    const [busy, setBusy] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [failed, setFailed] = useState(false);
    const quoteId = useId();

    async function act(action: () => Promise<unknown>) {
        setBusy(true);
        setFailed(false);
        try {
            await action();
            onChanged(item.id);
        } catch {
            setFailed(true);
            setBusy(false);
        }
    }

    const review = (status: "approved" | "rejected") =>
        act(() => apiSend("PATCH", `/api/overheard/${item.id}`, { status }));

    return (
        <li className="flex flex-col gap-4 border-2 border-ink p-5">
            <blockquote
                id={quoteId}
                className="font-mono text-lg wrap-break-word whitespace-pre-line"
            >
                «{item.text}»
            </blockquote>
            <p className="text-sm text-muted-foreground">
                {item.saidBy ? `${item.saidBy} · ` : ""}
                Sendt inn {formatDateTime(item.createdAt)}
            </p>
            <div className="flex flex-wrap items-center gap-3">
                {canUpdate && item.status !== "approved" ? (
                    <Button
                        type="button"
                        aria-describedby={quoteId}
                        onClick={() => review("approved")}
                        disabled={busy}
                        className={pillClass}
                    >
                        Godkjenn
                    </Button>
                ) : null}
                {canUpdate && item.status !== "rejected" ? (
                    <Button
                        type="button"
                        variant="outline"
                        aria-describedby={quoteId}
                        onClick={() => review("rejected")}
                        disabled={busy}
                        className={`${pillClass} border-2 border-ink`}
                    >
                        {item.status === "approved" ? "Skjul" : "Avvis"}
                    </Button>
                ) : null}
                {canDelete && !confirmDelete ? (
                    <button
                        type="button"
                        aria-describedby={quoteId}
                        onClick={() => setConfirmDelete(true)}
                        disabled={busy}
                        className="text-destructive underline underline-offset-4"
                    >
                        Slett
                    </button>
                ) : null}
                {confirmDelete ? (
                    <span className="flex flex-wrap items-center gap-3">
                        <span className="font-bold">Slette for godt?</span>
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={() =>
                                act(() =>
                                    apiSend(
                                        "DELETE",
                                        `/api/overheard/${item.id}`,
                                    ),
                                )
                            }
                            disabled={busy}
                            className={pillClass}
                        >
                            Ja, slett
                        </Button>
                        <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="text-link underline underline-offset-4"
                        >
                            Avbryt
                        </button>
                    </span>
                ) : null}
            </div>
            {failed ? (
                <p role="alert" className="text-destructive">
                    Det gikk ikke. Prøv igjen.
                </p>
            ) : null}
        </li>
    );
}

function ReviewList({
    status,
    empty,
    canUpdate,
    canDelete,
}: {
    status: Status;
    empty: string;
    canUpdate: boolean;
    canDelete: boolean;
}) {
    const [items, setItems] = useState<Item[] | null>(null);
    const [nextPage, setNextPage] = useState<number | null>(null);
    const [loadState, setLoadState] = useState<"idle" | "loading" | "error">(
        "idle",
    );

    const load = useCallback(
        async (page: number) => {
            setLoadState("loading");
            try {
                const result = await apiGet("/api/overheard/review", {
                    query: { status, page, pageSize: PAGE_SIZE },
                });
                setItems((current) =>
                    page === 0
                        ? result.items
                        : [...(current ?? []), ...result.items],
                );
                setNextPage(result.nextPage);
                setLoadState("idle");
            } catch {
                setLoadState("error");
            }
        },
        [status],
    );

    useEffect(() => {
        setItems(null);
        void load(0);
    }, [load]);

    if (items === null) {
        return loadState === "error" ? (
            <p role="alert" className="text-destructive">
                Fikk ikke hentet sitatene. Last siden på nytt.
            </p>
        ) : (
            <p className="text-muted-foreground">Henter …</p>
        );
    }
    if (items.length === 0) return <p className="text-lg">{empty}</p>;

    return (
        <>
            <ul className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {items.map((item) => (
                    <ReviewItem
                        key={item.id}
                        item={item}
                        canUpdate={canUpdate}
                        canDelete={canDelete}
                        onChanged={(id) =>
                            setItems((current) =>
                                (current ?? []).filter((i) => i.id !== id),
                            )
                        }
                    />
                ))}
            </ul>
            {nextPage !== null ? (
                <LoadMore
                    onClick={() => void load(nextPage)}
                    status={loadState}
                />
            ) : null}
        </>
    );
}

function ReviewPage() {
    const { status: sessionStatus, session } = useSession();
    const router = useRouter();
    const [tab, setTab] = useState<Status>("pending");

    useEffect(() => {
        if (sessionStatus === "anonymous") {
            void router.navigate({
                to: "/login",
                search: { neste: "/overhort/godkjenning" },
                replace: true,
            });
        }
    }, [sessionStatus, router]);

    if (sessionStatus !== "signed-in") {
        return (
            <div className="mx-auto w-full max-w-360 px-4 py-24 md:px-18">
                <p className="text-muted-foreground">Henter …</p>
            </div>
        );
    }

    const permissions = session.permissions;
    const canView = hasAnyPermission(permissions, [
        "overheard:view",
        "overheard:manage",
    ]);
    const canUpdate = hasAnyPermission(permissions, [
        "overheard:update",
        "overheard:manage",
    ]);
    const canDelete = hasAnyPermission(permissions, [
        "overheard:delete",
        "overheard:manage",
    ]);

    if (!canView) {
        return (
            <div className="mx-auto flex w-full max-w-360 flex-col gap-6 px-4 py-24 md:px-18">
                <PageHeading>Godkjenn Overhørt</PageHeading>
                <p className="text-lg">
                    Bare styret og Webba kan godkjenne sitater.{" "}
                    <Link
                        to="/overhort"
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        Til Overhørt
                    </Link>
                </p>
            </div>
        );
    }

    const active = TABS.find((t) => t.status === tab) ?? TABS[0];

    return (
        <div className="mx-auto flex w-full max-w-360 flex-col gap-10 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex flex-col gap-6">
                <PageHeading>Godkjenn Overhørt</PageHeading>
                <p className="max-w-3xl text-xl">
                    Sitater vises ikke før de er godkjent. Avvis det som henger
                    ut noen, og det som ikke er sagt i Leonardo.
                </p>
            </div>
            <div
                role="group"
                aria-label="Vis sitater"
                className="flex flex-wrap gap-2"
            >
                {TABS.map((t) => (
                    <button
                        key={t.status}
                        type="button"
                        aria-pressed={tab === t.status}
                        onClick={() => setTab(t.status)}
                        className="h-10 rounded-pill border-2 border-ink px-5 font-bold aria-pressed:bg-ink aria-pressed:text-background"
                    >
                        {t.label}
                    </button>
                ))}
            </div>
            {active ? (
                <ReviewList
                    key={active.status}
                    status={active.status}
                    empty={active.empty}
                    canUpdate={canUpdate}
                    canDelete={canDelete}
                />
            ) : null}
        </div>
    );
}
