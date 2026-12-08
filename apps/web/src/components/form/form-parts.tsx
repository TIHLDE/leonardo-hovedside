import { type ReactNode, useId } from "react";
import { Button } from "@leonardo/ui/ui/button";
import { Checkbox } from "@leonardo/ui/ui/checkbox";

export type FormStatus =
    | { kind: "idle" }
    | { kind: "sending" }
    | { kind: "sent" }
    | { kind: "error"; message: string };

export const inputClass =
    "h-10 rounded-none border-2 border-ink bg-background text-base";

export const textareaClass =
    "min-h-32 rounded-none border-2 border-ink bg-background text-base";

export function Field({
    id,
    label,
    optional = false,
    hint,
    children,
}: {
    id: string;
    label: string;
    optional?: boolean;
    hint?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col gap-2">
            <label htmlFor={id} className="text-lg font-bold">
                {label}
                {optional ? (
                    <span className="font-normal"> (valgfritt)</span>
                ) : null}
            </label>
            {children}
            {hint ? (
                <p className="text-sm text-muted-foreground">{hint}</p>
            ) : null}
        </div>
    );
}

export function CheckboxField({
    checked,
    onCheckedChange,
    children,
}: {
    checked: boolean;
    onCheckedChange: (checked: boolean) => void;
    children: string;
}) {
    const labelId = useId();
    return (
        <label className="flex cursor-pointer items-center gap-3 text-base">
            <Checkbox
                checked={checked}
                onCheckedChange={onCheckedChange}
                aria-labelledby={labelId}
                className="size-5 rounded-none border-2 border-ink"
            />
            <span id={labelId}>{children}</span>
        </label>
    );
}

export function CheckboxGroup({
    legend,
    options,
    value,
    onChange,
    optional = false,
}: {
    legend: string;
    options: readonly string[];
    value: string[];
    onChange: (next: string[]) => void;
    optional?: boolean;
}) {
    return (
        <fieldset className="flex flex-col gap-3">
            <legend className="mb-2 text-lg font-bold">
                {legend}
                {optional ? (
                    <span className="font-normal"> (valgfritt)</span>
                ) : null}
            </legend>
            <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
                {options.map((option) => (
                    <CheckboxField
                        key={option}
                        checked={value.includes(option)}
                        onCheckedChange={(checked) =>
                            onChange(
                                checked
                                    ? [...value, option]
                                    : value.filter((v) => v !== option),
                            )
                        }
                    >
                        {option}
                    </CheckboxField>
                ))}
            </div>
        </fieldset>
    );
}

export function SubmitButton({
    status,
    busyLabel = "Sender …",
    children,
}: {
    status: FormStatus;
    busyLabel?: string;
    children: string;
}) {
    return (
        <Button
            type="submit"
            disabled={status.kind === "sending"}
            className="h-12 rounded-pill px-8 text-lg font-bold tracking-nav italic shadow-raised"
        >
            {status.kind === "sending" ? busyLabel : children}
        </Button>
    );
}

export function FormFeedback({
    status,
    sent,
}: {
    status: FormStatus;
    sent: string;
}) {
    return (
        <div aria-live="polite">
            {status.kind === "sent" ? (
                <p className="text-lg font-bold text-link">{sent}</p>
            ) : null}
            {status.kind === "error" ? (
                <p role="alert" className="text-destructive">
                    {status.message}
                </p>
            ) : null}
        </div>
    );
}
