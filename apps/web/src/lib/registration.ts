import { formatDateTime } from "./date";
import type { components } from "@leonardo/sdk";

type Event = components["schemas"]["Event"];

export type RegistrationInput = Pick<
    Event,
    | "requiresSigningUp"
    | "closed"
    | "registrationStart"
    | "registrationEnd"
    | "endTime"
    | "capacity"
    | "registeredCount"
    | "allowWaitlist"
>;

export type RegistrationState =
    | { kind: "ended" }
    | { kind: "not-required" }
    | { kind: "closed" }
    | { kind: "not-open"; opensAt: string }
    | {
          kind: "open";
          closesAt: string | null;
          full: boolean;
          waitlist: boolean;
      };

export function registrationState(
    event: RegistrationInput,
    now: Date = new Date(),
): RegistrationState {
    const time = now.getTime();
    if (new Date(event.endTime).getTime() <= time) return { kind: "ended" };
    if (!event.requiresSigningUp) return { kind: "not-required" };
    if (event.closed) return { kind: "closed" };
    if (
        event.registrationStart &&
        time < new Date(event.registrationStart).getTime()
    ) {
        return { kind: "not-open", opensAt: event.registrationStart };
    }
    if (
        event.registrationEnd &&
        time >= new Date(event.registrationEnd).getTime()
    ) {
        return { kind: "closed" };
    }
    const full =
        event.capacity !== null && event.registeredCount >= event.capacity;
    return {
        kind: "open",
        closesAt: event.registrationEnd,
        full,
        waitlist: full && event.allowWaitlist,
    };
}

export function describeRegistration(state: RegistrationState) {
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
