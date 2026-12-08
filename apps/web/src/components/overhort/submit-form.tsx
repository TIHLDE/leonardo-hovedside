import { type FormEvent, useId, useState } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { Input } from "@leonardo/ui/ui/input";
import { Textarea } from "@leonardo/ui/ui/textarea";
import { ApiError, apiPost } from "#/lib/api";

const TEXT_MAX = 500;
const SAID_BY_MAX = 100;

type Status =
    | { kind: "idle" }
    | { kind: "sending" }
    | { kind: "sent" }
    | { kind: "error"; message: string };

function errorMessage(error: unknown) {
    if (error instanceof ApiError && error.status === 429) {
        return "Du har sendt inn mange sitater. Prøv igjen om en time.";
    }
    if (error instanceof ApiError && error.status === 400) {
        return "Sitatet må være mellom 3 og 500 tegn.";
    }
    return "Vi fikk ikke sendt sitatet. Prøv igjen om litt.";
}

export function SubmitForm() {
    const textId = useId();
    const saidById = useId();
    const [text, setText] = useState("");
    const [saidBy, setSaidBy] = useState("");
    const [status, setStatus] = useState<Status>({ kind: "idle" });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (text.trim().length < 3) {
            setStatus({
                kind: "error",
                message: "Skriv minst tre tegn.",
            });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await apiPost("/api/overheard", {
                text,
                saidBy: saidBy.trim() || undefined,
            });
            setText("");
            setSaidBy("");
            setStatus({ kind: "sent" });
        } catch (error) {
            setStatus({ kind: "error", message: errorMessage(error) });
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
                <label htmlFor={textId} className="text-lg font-bold">
                    Hva hørte du?
                </label>
                <Textarea
                    id={textId}
                    value={text}
                    onChange={(event) => {
                        setText(event.target.value);
                        if (status.kind !== "sending") {
                            setStatus({ kind: "idle" });
                        }
                    }}
                    maxLength={TEXT_MAX}
                    rows={4}
                    required
                    aria-invalid={status.kind === "error" || undefined}
                    className="min-h-32 rounded-none border-2 border-ink bg-background font-mono"
                />
                <p className="text-sm text-muted-foreground">
                    {text.length} av {TEXT_MAX} tegn
                </p>
            </div>
            <div className="flex flex-col gap-2">
                <label htmlFor={saidById} className="text-lg font-bold">
                    Hvem sa det?{" "}
                    <span className="font-normal">(valgfritt)</span>
                </label>
                <Input
                    id={saidById}
                    value={saidBy}
                    onChange={(event) => setSaidBy(event.target.value)}
                    maxLength={SAID_BY_MAX}
                    autoComplete="off"
                    className="h-10 rounded-none border-2 border-ink bg-background"
                />
            </div>
            <div className="flex flex-wrap items-center gap-5">
                <Button
                    type="submit"
                    disabled={status.kind === "sending"}
                    className="h-12 rounded-pill px-8 text-lg font-bold tracking-nav italic shadow-raised"
                >
                    {status.kind === "sending" ? "Sender …" : "Send inn"}
                </Button>
                <p className="text-muted-foreground">
                    Anonymt. Styret ser på sitatet før det vises.
                </p>
            </div>
            <div aria-live="polite">
                {status.kind === "sent" ? (
                    <p className="text-lg font-bold text-link">
                        Takk! Sitatet er sendt til styret.
                    </p>
                ) : null}
                {status.kind === "error" ? (
                    <p role="alert" className="text-destructive">
                        {status.message}
                    </p>
                ) : null}
            </div>
        </form>
    );
}
