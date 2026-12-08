import type { components } from "@leonardo/sdk";
import { API_URL } from "./api";

type Event = components["schemas"]["Event"];
export type OwnRegistration = NonNullable<Event["registration"]>;

export class RegistrationError extends Error {
    constructor(
        readonly status: number,
        readonly apiMessage: string,
    ) {
        super(apiMessage || `påmelding svarte ${status}`);
    }
}

async function request<T>(
    method: "POST" | "DELETE" | "PATCH",
    path: string,
    body?: unknown,
): Promise<T> {
    const response = await fetch(new URL(path, API_URL), {
        method,
        credentials: "include",
        headers: {
            accept: "application/json",
            "content-type": "application/json",
        },
        body: JSON.stringify(body ?? {}),
    });
    if (!response.ok) {
        const data = (await response.json().catch(() => null)) as {
            message?: string;
        } | null;
        throw new RegistrationError(response.status, data?.message ?? "");
    }
    return response.json() as Promise<T>;
}

export function register(eventId: string) {
    return request("POST", `/api/event/${eventId}/registration`);
}

export function unregister(eventId: string) {
    return request("DELETE", `/api/event/${eventId}/registration`);
}

export function acceptEventRules() {
    return request("PATCH", "/api/user/me/settings", {
        acceptsEventRules: true,
    });
}

export function startPayment(eventId: string, returnUrl: string) {
    return request<{ checkoutUrl: string }>(
        "POST",
        `/api/event/${eventId}/payment`,
        { returnUrl },
    );
}

export function confirmPayment(eventId: string) {
    return request<{ status: "paid" | "pending" | "failed" | "none" }>(
        "POST",
        `/api/event/${eventId}/payment/confirm`,
    );
}

export type RegisterProblem =
    | { kind: "rules" }
    | { kind: "message"; text: string };

export function registerProblem(error: unknown): RegisterProblem {
    if (!(error instanceof RegistrationError)) {
        return {
            kind: "message",
            text: "Fikk ikke kontakt. Prøv igjen om litt.",
        };
    }
    const message = error.apiMessage;
    if (error.status === 403 && message.includes("event rules")) {
        return { kind: "rules" };
    }
    if (error.status === 403 && message.includes("permission")) {
        return {
            kind: "message",
            text: "Kontoen din kan ikke melde seg på ennå. Den må først godkjennes som medlem.",
        };
    }
    if (error.status === 403 && message.includes("priority pool")) {
        return {
            kind: "message",
            text: "Arrangementet er bare for noen kull eller grupper, og du er ikke blant dem.",
        };
    }
    if (error.status === 403 && message.includes("only open to students")) {
        return {
            kind: "message",
            text: "Arrangementet er bare for studenter ved et bestemt institutt.",
        };
    }
    if (error.status === 403 && /[æøå]/i.test(message)) {
        return { kind: "message", text: message };
    }
    if (error.status === 409 && message.includes("already registered")) {
        return { kind: "message", text: "Du er allerede påmeldt." };
    }
    if (error.status === 409 && message.includes("not opened")) {
        return { kind: "message", text: "Påmeldingen har ikke åpnet ennå." };
    }
    if (error.status === 409) {
        return { kind: "message", text: "Påmeldingen er stengt." };
    }
    if (error.status === 401) {
        return { kind: "message", text: "Du må logge inn på nytt." };
    }
    return {
        kind: "message",
        text: "Påmeldingen feilet. Prøv igjen om litt.",
    };
}

export function unregisterProblem(error: unknown) {
    if (error instanceof RegistrationError && error.status === 403) {
        return "Du kan ikke melde deg av når plassen er betalt, eller når arrangementet er over. Ta kontakt med arrangøren.";
    }
    return "Avmeldingen feilet. Prøv igjen om litt.";
}

export function lateCancellation(
    event: Pick<
        Event,
        "cancellationDeadline" | "canCauseStrikes" | "isPaidEvent"
    >,
    registration: Pick<OwnRegistration, "status">,
    now: Date = new Date(),
) {
    if (!event.canCauseStrikes || event.isPaidEvent) return false;
    if (registration.status !== "registered") return false;
    if (!event.cancellationDeadline) return false;
    return now.getTime() > new Date(event.cancellationDeadline).getTime();
}
