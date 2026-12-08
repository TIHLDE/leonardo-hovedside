import { Link, useRouter } from "@tanstack/react-router";
import { type FormEvent, useId, useState } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { Input } from "@leonardo/ui/ui/input";
import {
    Field,
    FormFeedback,
    type FormStatus,
    inputClass,
    SubmitButton,
} from "#/components/form/form-parts";
import { AuthError, signInWithFeide, signInWithPassword } from "#/lib/auth";
import { useSession } from "./session-provider";

const feideButtonClass =
    "h-12 w-full rounded-pill px-8 text-lg font-bold tracking-nav italic shadow-raised";

function passwordErrorMessage(error: unknown) {
    if (error instanceof AuthError && error.status === 403) {
        return "Bekreft e-posten din først. Vi har sendt deg en lenke.";
    }
    if (error instanceof AuthError && error.status === 429) {
        return "For mange forsøk. Vent et minutt og prøv igjen.";
    }
    if (error instanceof AuthError && error.status === 401) {
        return "Feil brukernavn, e-post eller passord.";
    }
    return "Innloggingen feilet. Prøv igjen, eller logg inn med Feide.";
}

function FeideButton({
    next,
    requestSignUp = false,
    children,
}: {
    next: string;
    requestSignUp?: boolean;
    children: string;
}) {
    const [state, setState] = useState<"idle" | "busy" | "error">("idle");

    async function start() {
        setState("busy");
        try {
            await signInWithFeide({ next, requestSignUp });
        } catch {
            setState("error");
        }
    }

    return (
        <div className="flex flex-col gap-2">
            <Button
                type="button"
                onClick={start}
                disabled={state === "busy"}
                className={feideButtonClass}
            >
                {state === "busy" ? "Sender deg til Feide …" : children}
            </Button>
            {state === "error" ? (
                <p role="alert" className="text-destructive">
                    Fikk ikke kontakt med Feide. Prøv igjen om litt.
                </p>
            ) : null}
        </div>
    );
}

function PasswordForm({ next }: { next: string }) {
    const identifierId = useId();
    const passwordId = useId();
    const router = useRouter();
    const { refresh } = useSession();
    const [identifier, setIdentifier] = useState("");
    const [password, setPassword] = useState("");
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!identifier.trim() || !password) {
            setStatus({
                kind: "error",
                message: "Fyll inn både brukernavn eller e-post og passord.",
            });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await signInWithPassword(identifier, password);
            await refresh();
            router.history.push(next);
        } catch (error) {
            setPassword("");
            setStatus({ kind: "error", message: passwordErrorMessage(error) });
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <Field id={identifierId} label="Brukernavn eller e-post">
                <Input
                    id={identifierId}
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    className={inputClass}
                />
            </Field>
            <Field
                id={passwordId}
                label="Passord"
                hint={
                    <Link
                        to="/glemt-passord"
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        Glemt passordet?
                    </Link>
                }
            >
                <Input
                    id={passwordId}
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                    className={inputClass}
                />
            </Field>
            <FormFeedback status={status} sent="" />
            <div>
                <SubmitButton status={status} busyLabel="Logger inn …">
                    Logg inn
                </SubmitButton>
            </div>
        </form>
    );
}

export function LoginForm({ next }: { next: string }) {
    return (
        <div className="flex flex-col gap-8">
            <div className="flex flex-col gap-3">
                <FeideButton next={next}>Logg inn med Feide</FeideButton>
                <p className="text-sm text-muted-foreground">
                    Bruk Feide hvis du studerer ved NTNU. Da kobles du til
                    kullet ditt automatisk.
                </p>
            </div>
            <div className="flex items-center gap-4" aria-hidden>
                <span className="h-0.5 flex-1 bg-ink" />
                <span className="text-sm font-bold uppercase">eller</span>
                <span className="h-0.5 flex-1 bg-ink" />
            </div>
            <PasswordForm next={next} />
        </div>
    );
}

export function SignUpPrompt({ next }: { next: string }) {
    return (
        <div className="flex flex-col gap-5">
            <h2 className="text-2xl font-bold italic">
                Vi fant ingen konto for deg
            </h2>
            <p className="text-lg">
                Er du ny i Leonardo, kan du lage en konto med Feide nå. Har du
                hatt konto før, kan den ha en annen e-post. Logg da inn med
                passord, eller ta kontakt med Webba.
            </p>
            <FeideButton next={next} requestSignUp>
                Ja, opprett konto med Feide
            </FeideButton>
            <Link
                to="/login"
                search={{ neste: next }}
                className="self-start text-link underline underline-offset-4 hover:text-primary"
            >
                Nei, tilbake til innlogging
            </Link>
        </div>
    );
}
