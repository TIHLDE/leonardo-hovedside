import { Link } from "@tanstack/react-router";
import { type FormEvent, useId, useState } from "react";
import { Input } from "@leonardo/ui/ui/input";
import {
    Field,
    FormFeedback,
    type FormStatus,
    inputClass,
    SubmitButton,
} from "#/components/form/form-parts";
import { requestPasswordReset, resetPassword } from "#/lib/auth";

const PASSWORD_MIN = 8;

export function RequestResetForm() {
    const emailId = useId();
    const [email, setEmail] = useState("");
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!email.includes("@")) {
            setStatus({ kind: "error", message: "Skriv inn e-posten din." });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await requestPasswordReset(email);
            setStatus({ kind: "sent" });
        } catch {
            setStatus({
                kind: "error",
                message: "Noe gikk galt. Prøv igjen om litt.",
            });
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <Field id={emailId} label="E-post">
                <Input
                    id={emailId}
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    autoComplete="email"
                    className={inputClass}
                />
            </Field>
            <FormFeedback
                status={status}
                sent="Finnes det en konto med denne e-posten, får du en lenke om litt."
            />
            <div>
                <SubmitButton status={status}>Send lenke</SubmitButton>
            </div>
        </form>
    );
}

export function NewPasswordForm({ token }: { token: string }) {
    const passwordId = useId();
    const repeatId = useId();
    const [password, setPassword] = useState("");
    const [repeat, setRepeat] = useState("");
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (password.length < PASSWORD_MIN) {
            setStatus({
                kind: "error",
                message: `Passordet må ha minst ${PASSWORD_MIN} tegn.`,
            });
            return;
        }
        if (password !== repeat) {
            setStatus({ kind: "error", message: "Passordene er ikke like." });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await resetPassword(token, password);
            setStatus({ kind: "sent" });
        } catch {
            setStatus({
                kind: "error",
                message:
                    "Lenken virker ikke lenger. Be om en ny og prøv igjen.",
            });
        }
    }

    if (status.kind === "sent") {
        return (
            <div className="flex flex-col gap-4">
                <p className="text-lg font-bold text-link">
                    Passordet er endret.
                </p>
                <Link
                    to="/login"
                    className="text-link underline underline-offset-4 hover:text-primary"
                >
                    Logg inn
                </Link>
            </div>
        );
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <Field
                id={passwordId}
                label="Nytt passord"
                hint={`Minst ${PASSWORD_MIN} tegn.`}
            >
                <Input
                    id={passwordId}
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="new-password"
                    className={inputClass}
                />
            </Field>
            <Field id={repeatId} label="Gjenta passordet">
                <Input
                    id={repeatId}
                    type="password"
                    value={repeat}
                    onChange={(event) => setRepeat(event.target.value)}
                    autoComplete="new-password"
                    className={inputClass}
                />
            </Field>
            <FormFeedback status={status} sent="" />
            <div>
                <SubmitButton status={status} busyLabel="Lagrer …">
                    Lagre passord
                </SubmitButton>
            </div>
        </form>
    );
}
