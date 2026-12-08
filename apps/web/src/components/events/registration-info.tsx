import { Link } from "@tanstack/react-router";
import { formatDateTime } from "#/lib/date";
import type { RegistrationState } from "#/lib/registration";

function describe(state: RegistrationState) {
    switch (state.kind) {
        case "ended":
            return "Arrangementet er over.";
        case "not-required":
            return "Ingen påmelding. Bare møt opp.";
        case "closed":
            return "Påmeldingen er stengt.";
        case "not-open":
            return `Påmeldingen åpner ${formatDateTime(state.opensAt)}.`;
        case "open": {
            const deadline = state.closesAt
                ? ` til ${formatDateTime(state.closesAt)}`
                : "";
            if (state.waitlist) {
                return `Fullt, men du kan sette deg på venteliste${deadline}.`;
            }
            if (state.full) return "Arrangementet er fullt.";
            return `Påmeldingen er åpen${deadline}.`;
        }
    }
}

export function RegistrationInfo({ state }: { state: RegistrationState }) {
    const canAct = state.kind === "open" && (!state.full || state.waitlist);
    return (
        <div className="flex flex-col items-start gap-4 border-2 border-ink p-5">
            <p className="text-lg">{describe(state)}</p>
            {canAct ? (
                <Link
                    to="/login"
                    className="flex min-h-12 items-center rounded-pill bg-primary px-6 py-2 text-base font-bold sm:px-8 sm:text-lg tracking-nav text-primary-foreground italic shadow-raised transition-transform duration-150 ease-out hover:-translate-y-0.5 active:translate-y-px"
                >
                    Logg inn for å melde deg på
                </Link>
            ) : null}
        </div>
    );
}
