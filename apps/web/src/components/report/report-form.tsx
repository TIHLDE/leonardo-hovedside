import { type FormEvent, useId, useState } from "react";
import { Input } from "@leonardo/ui/ui/input";
import { Textarea } from "@leonardo/ui/ui/textarea";
import {
    Field,
    FormFeedback,
    type FormStatus,
    inputClass,
    SubmitButton,
    textareaClass,
} from "#/components/form/form-parts";
import { ApiError, apiPost } from "#/lib/api";
import { ORG } from "#/lib/org";

const MESSAGE_MIN = 10;
const MESSAGE_MAX = 5000;

function errorMessage(error: unknown) {
    if (error instanceof ApiError && error.status === 429) {
        return `Du har sendt mange meldinger. Prøv igjen om en time, eller send e-post til ${ORG.whistleblowingEmail}.`;
    }
    if (error instanceof ApiError && error.status === 400) {
        return `Meldingen må være mellom ${MESSAGE_MIN} og ${MESSAGE_MAX} tegn.`;
    }
    return `Meldingen ble ikke sendt. Send den på e-post til ${ORG.whistleblowingEmail}.`;
}

export function ReportForm() {
    const messageId = useId();
    const contactId = useId();
    const [message, setMessage] = useState("");
    const [contact, setContact] = useState("");
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (message.trim().length < MESSAGE_MIN) {
            setStatus({
                kind: "error",
                message: `Skriv litt mer, minst ${MESSAGE_MIN} tegn.`,
            });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await apiPost("/api/whistleblowing", {
                message,
                contact: contact.trim() || undefined,
            });
            setMessage("");
            setContact("");
            setStatus({ kind: "sent" });
        } catch (error) {
            setStatus({ kind: "error", message: errorMessage(error) });
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-5">
            <Field
                id={messageId}
                label="Hva vil du si fra om?"
                hint={`${message.length} av ${MESSAGE_MAX} tegn`}
            >
                <Textarea
                    id={messageId}
                    value={message}
                    onChange={(event) => {
                        setMessage(event.target.value);
                        if (status.kind !== "sending") {
                            setStatus({ kind: "idle" });
                        }
                    }}
                    maxLength={MESSAGE_MAX}
                    rows={6}
                    required
                    aria-invalid={status.kind === "error" || undefined}
                    className={textareaClass}
                />
            </Field>
            <Field
                id={contactId}
                label="Hvordan kan vi nå deg?"
                optional
                hint="E-post eller telefon. La feltet stå tomt for å være helt anonym."
            >
                <Input
                    id={contactId}
                    value={contact}
                    onChange={(event) => setContact(event.target.value)}
                    maxLength={320}
                    autoComplete="off"
                    className={inputClass}
                />
            </Field>
            <div className="flex flex-wrap items-center gap-5">
                <SubmitButton status={status}>Send</SubmitButton>
                <p className="text-muted-foreground">
                    Meldingen lagres ikke. Den går rett til varslingsorganet.
                </p>
            </div>
            <FormFeedback
                status={status}
                sent="Takk. Meldingen er sendt til varslingsorganet."
            />
        </form>
    );
}
