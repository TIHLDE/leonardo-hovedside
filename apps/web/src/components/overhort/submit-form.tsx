import { type FormEvent, useId, useState } from "react";
import { Input } from "@leonardo/ui/ui/input";
import { Textarea } from "@leonardo/ui/ui/textarea";
import { cn } from "@leonardo/ui/utils";
import {
    Field,
    FormFeedback,
    type FormStatus,
    inputClass,
    SubmitButton,
    textareaClass,
} from "#/components/form/form-parts";
import { ApiError, apiPost } from "#/lib/api";

const TEXT_MAX = 500;
const SAID_BY_MAX = 100;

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
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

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
            <Field
                id={textId}
                label="Hva hørte du?"
                hint={`${text.length} av ${TEXT_MAX} tegn`}
            >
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
                    className={cn(textareaClass, "font-mono")}
                />
            </Field>
            <Field id={saidById} label="Hvem sa det?" optional>
                <Input
                    id={saidById}
                    value={saidBy}
                    onChange={(event) => setSaidBy(event.target.value)}
                    maxLength={SAID_BY_MAX}
                    autoComplete="off"
                    className={inputClass}
                />
            </Field>
            <div className="flex flex-wrap items-center gap-5">
                <SubmitButton status={status}>Send inn</SubmitButton>
                <p className="text-muted-foreground">
                    Anonymt. Styret ser på sitatet før det vises.
                </p>
            </div>
            <FormFeedback
                status={status}
                sent="Takk! Sitatet er sendt til styret."
            />
        </form>
    );
}
