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
