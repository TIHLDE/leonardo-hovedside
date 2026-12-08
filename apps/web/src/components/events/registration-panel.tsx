import type { components } from "@leonardo/sdk";
import { Link, useLocation } from "@tanstack/react-router";
import { useCallback, useEffect, useId, useState } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { Checkbox } from "@leonardo/ui/ui/checkbox";
import { useSession } from "#/components/auth/session-provider";
import { ctaClass } from "#/components/site/cta";
import { apiGet } from "#/lib/api";
import { absoluteUrl } from "#/lib/auth";
import { formatDateTime } from "#/lib/date";
import {
    acceptEventRules,
    confirmPayment,
    lateCancellation,
    register,
    type RegisterProblem,
    registerProblem,
    startPayment,
    unregister,
    unregisterProblem,
} from "#/lib/event-registration";
import { describeRegistration, registrationState } from "#/lib/registration";

type Event = components["schemas"]["Event"];

const POLL_MS = 1500;
const POLL_LIMIT = 8;

const buttonClass =
    "h-12 rounded-pill px-8 text-lg font-bold tracking-nav italic shadow-raised";
const linkClass = "text-link underline underline-offset-4 hover:text-primary";

function RulesConsent({
    busy,
    onAccept,
}: {
    busy: boolean;
    onAccept: () => void;
}) {
    const labelId = useId();
    const [checked, setChecked] = useState(false);
    return (
        <div className="flex flex-col gap-4">
            <p className="text-lg">
                Før første påmelding må du godta arrangementsreglene.
            </p>
            <label className="flex cursor-pointer items-start gap-3">
                <Checkbox
                    checked={checked}
                    onCheckedChange={setChecked}
                    aria-labelledby={labelId}
                    className="mt-1 size-5 rounded-none border-2 border-ink"
                />
                <span id={labelId}>
                    Jeg har lest og godtar{" "}
                    <Link
                        to="/arrangementsregler"
                        target="_blank"
                        className={linkClass}
                    >
                        arrangementsreglene
                    </Link>
                    .
                </span>
            </label>
            <div>
                <Button
                    type="button"
                    onClick={onAccept}
                    disabled={!checked || busy}
                    className={buttonClass}
                >
                    {busy ? "Melder på …" : "Godta og meld meg på"}
                </Button>
            </div>
        </div>
    );
}

function statusText(
    registration: NonNullable<Event["registration"]>,
    event: Event,
) {
    switch (registration.status) {
        case "registered":
            if (event.isPaidEvent && !registration.hasPaid) {
                return registration.paymentExpiresAt
                    ? `Du har fått plass. Betal innen ${formatDateTime(registration.paymentExpiresAt)}, ellers går plassen videre.`
                    : "Du har fått plass. Betal for å beholde den.";
            }
            return event.isPaidEvent
                ? "Du er påmeldt, og plassen er betalt."
                : "Du er påmeldt.";
        case "waitlisted":
            return registration.waitlistPosition
                ? `Du står på venteliste, som nummer ${registration.waitlistPosition}.`
                : "Du står på venteliste.";
        case "pending":
            return "Vi behandler påmeldingen din …";
        default:
            return null;
    }
}

export function RegistrationPanel({ initial }: { initial: Event }) {
    const { status: sessionStatus } = useSession();
    const pathname = useLocation({ select: (location) => location.pathname });
    const [event, setEvent] = useState(initial);
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState<RegisterProblem | null>(null);
    const [confirmingCancel, setConfirmingCancel] = useState(false);
    const [polls, setPolls] = useState(0);

    const reload = useCallback(async () => {
        try {
            setEvent(
                await apiGet("/api/event/{eventId}", {
                    params: { eventId: initial.id },
                }),
            );
        } catch {
            return;
        }
    }, [initial.id]);

    useEffect(() => {
        if (sessionStatus !== "signed-in") return;
        const params = new URLSearchParams(window.location.search);
        if (params.has("betaling")) {
            window.history.replaceState(null, "", window.location.pathname);
            void confirmPayment(initial.id)
                .catch(() => null)
                .then(reload);
            return;
        }
        void reload();
    }, [sessionStatus, reload, initial.id]);

    const pending = event.registration?.status === "pending";
    useEffect(() => {
        if (!pending || polls >= POLL_LIMIT) return;
        const timer = setTimeout(() => {
            setPolls((count) => count + 1);
            void reload();
        }, POLL_MS);
        return () => clearTimeout(timer);
    }, [pending, polls, reload]);

    async function run(action: () => Promise<unknown>) {
        setBusy(true);
        setProblem(null);
        try {
            await action();
            setPolls(0);
            await reload();
        } catch (error) {
            setProblem(registerProblem(error));
        } finally {
            setBusy(false);
        }
    }

    async function cancel() {
        setBusy(true);
        setProblem(null);
        try {
            await unregister(event.id);
            setConfirmingCancel(false);
            await reload();
        } catch (error) {
            setProblem({ kind: "message", text: unregisterProblem(error) });
        } finally {
            setBusy(false);
        }
    }

    async function pay() {
        setBusy(true);
        setProblem(null);
        try {
            const { checkoutUrl } = await startPayment(
                event.id,
                absoluteUrl(`${pathname}?betaling=1`),
            );
            window.location.href = checkoutUrl;
        } catch {
            setProblem({
                kind: "message",
                text: "Fikk ikke startet betalingen. Prøv igjen om litt.",
            });
            setBusy(false);
        }
    }

    const state = registrationState(event);
    const registration =
        event.registration && event.registration.status !== "cancelled"
            ? event.registration
            : null;
    const canAct = state.kind === "open" && (!state.full || state.waitlist);
    const ended = state.kind === "ended";
    const mustPay =
        registration?.status === "registered" &&
        event.isPaidEvent &&
        !registration.hasPaid;
    const canCancel = registration && !registration.hasPaid && !ended;
    const late = registration ? lateCancellation(event, registration) : false;

    return (
        <div
            aria-busy={busy || pending}
            className="flex flex-col items-start gap-4 border-2 border-ink p-5"
        >
            <p className="text-lg" aria-live="polite">
                {registration
                    ? statusText(registration, event)
                    : describeRegistration(state)}
            </p>

            {problem?.kind === "rules" ? (
                <RulesConsent
                    busy={busy}
                    onAccept={() =>
                        run(async () => {
                            await acceptEventRules();
                            await register(event.id);
                        })
                    }
                />
            ) : null}
            {problem?.kind === "message" ? (
                <p role="alert" className="text-destructive">
                    {problem.text}
                </p>
            ) : null}

            {!registration && canAct && problem?.kind !== "rules" ? (
                sessionStatus === "signed-in" ? (
                    <Button
                        type="button"
                        onClick={() => run(() => register(event.id))}
                        disabled={busy}
                        className={buttonClass}
                    >
                        {busy
                            ? "Melder på …"
                            : state.kind === "open" && state.waitlist
                              ? "Sett meg på venteliste"
                              : "Meld meg på"}
                    </Button>
                ) : (
                    <Link
                        to="/login"
                        search={{ neste: pathname }}
                        className={ctaClass}
                    >
                        Logg inn for å melde deg på
                    </Link>
                )
            ) : null}

            {mustPay ? (
                <Button
                    type="button"
                    onClick={pay}
                    disabled={busy}
                    className={buttonClass}
                >
                    {busy ? "Sender deg til Vipps …" : "Betal med Vipps"}
                </Button>
            ) : null}

            {canCancel && !confirmingCancel ? (
                <button
                    type="button"
                    onClick={() =>
                        late ? setConfirmingCancel(true) : void cancel()
                    }
                    disabled={busy}
                    className={linkClass}
                >
                    Meld meg av
                </button>
            ) : null}

            {confirmingCancel ? (
                <div className="flex flex-col gap-3">
                    <p className="font-bold">
                        Fristen for avmelding var{" "}
                        {event.cancellationDeadline
                            ? formatDateTime(event.cancellationDeadline)
                            : "før nå"}
                        . Melder du deg av nå, kan du få en prikk.
                    </p>
                    <div className="flex flex-wrap items-center gap-4">
                        <Button
                            type="button"
                            variant="destructive"
                            onClick={cancel}
                            disabled={busy}
                            className="h-10 rounded-pill px-6 font-bold"
                        >
                            {busy ? "Melder av …" : "Meld meg av likevel"}
                        </Button>
                        <button
                            type="button"
                            onClick={() => setConfirmingCancel(false)}
                            className={linkClass}
                        >
                            Behold plassen
                        </button>
                    </div>
                </div>
            ) : null}

            {registration && pending && polls >= POLL_LIMIT ? (
                <p className="text-sm text-muted-foreground">
                    Det tar litt tid. Last siden på nytt om et minutt.
                </p>
            ) : null}
        </div>
    );
}
