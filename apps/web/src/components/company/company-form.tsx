import { type ChangeEvent, type FormEvent, useId, useState } from "react";
import { Input } from "@leonardo/ui/ui/input";
import { Textarea } from "@leonardo/ui/ui/textarea";
import {
    CheckboxField,
    CheckboxGroup,
    Field,
    FormFeedback,
    type FormStatus,
    inputClass,
    SubmitButton,
    textareaClass,
} from "#/components/form/form-parts";
import { ApiError, apiPost } from "#/lib/api";
import {
    CLASS_LEVELS,
    EVENT_TYPES,
    splitList,
    upcomingSemesters,
} from "#/lib/company";
import { ORG } from "#/lib/org";

const EMPTY = {
    company: "",
    contactName: "",
    contactEmail: "",
    phone: "",
    companyType: "",
    about: "",
    themes: "",
    participants: "",
    comment: "",
};

function missingFields(
    values: typeof EMPTY,
    eventTypes: string[],
    semesters: string[],
) {
    const missing: string[] = [];
    if (!values.company.trim()) missing.push("bedrift");
    if (!values.contactName.trim()) missing.push("kontaktperson");
    if (!/^\S+@\S+\.\S+$/.test(values.contactEmail.trim()))
        missing.push("gyldig e-post");
    if (!values.companyType.trim()) missing.push("type bedrift");
    if (!values.about.trim()) missing.push("om bedriften");
    if (eventTypes.length === 0) missing.push("hva dere ønsker");
    if (semesters.length === 0) missing.push("semester");
    return missing;
}

function errorMessage(error: unknown) {
    if (error instanceof ApiError && error.status === 429) {
        return `Dere har sendt mange henvendelser. Prøv igjen senere, eller send e-post til ${ORG.businessEmail}.`;
    }
    if (error instanceof ApiError && error.status === 400) {
        return "Noe i skjemaet er ikke fylt ut riktig. Sjekk feltene og prøv igjen.";
    }
    return `Vi fikk ikke sendt henvendelsen. Prøv igjen, eller send e-post til ${ORG.businessEmail}.`;
}

export function CompanyForm() {
    const ids = {
        company: useId(),
        contactName: useId(),
        contactEmail: useId(),
        phone: useId(),
        companyType: useId(),
        about: useId(),
        themes: useId(),
        participants: useId(),
        comment: useId(),
    };
    const [semesterOptions] = useState(() => upcomingSemesters(new Date()));
    const [values, setValues] = useState(EMPTY);
    const [eventTypes, setEventTypes] = useState<string[]>([]);
    const [semesters, setSemesters] = useState<string[]>([]);
    const [classLevels, setClassLevels] = useState<string[]>([]);
    const [hasOffice, setHasOffice] = useState(false);
    const [status, setStatus] = useState<FormStatus>({ kind: "idle" });

    function set(key: keyof typeof EMPTY) {
        return (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setValues((current) => ({ ...current, [key]: event.target.value }));
    }

    async function submit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const missing = missingFields(values, eventTypes, semesters);
        if (missing.length > 0) {
            setStatus({
                kind: "error",
                message: `Fyll inn ${missing.join(", ")}.`,
            });
            return;
        }
        setStatus({ kind: "sending" });
        try {
            await apiPost("/api/company/contact", {
                company: values.company.trim(),
                contactName: values.contactName.trim(),
                contactEmail: values.contactEmail.trim(),
                phone: values.phone.trim() || undefined,
                companyType: values.companyType.trim(),
                hasTrondheimOffice: hasOffice,
                about: values.about.trim(),
                themes: splitList(values.themes),
                classLevels,
                participants: values.participants.trim() || undefined,
                extras: [],
                eventTypes,
                semesters,
                comment: values.comment.trim(),
            });
            setValues(EMPTY);
            setEventTypes([]);
            setSemesters([]);
            setClassLevels([]);
            setHasOffice(false);
            setStatus({ kind: "sent" });
        } catch (error) {
            setStatus({ kind: "error", message: errorMessage(error) });
        }
    }

    return (
        <form onSubmit={submit} noValidate className="flex flex-col gap-8">
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field id={ids.company} label="Bedrift">
                    <Input
                        id={ids.company}
                        value={values.company}
                        onChange={set("company")}
                        maxLength={200}
                        autoComplete="organization"
                        className={inputClass}
                    />
                </Field>
                <Field
                    id={ids.companyType}
                    label="Type bedrift"
                    hint="For eksempel designbyrå, startup eller produsent."
                >
                    <Input
                        id={ids.companyType}
                        value={values.companyType}
                        onChange={set("companyType")}
                        maxLength={100}
                        className={inputClass}
                    />
                </Field>
                <Field id={ids.contactName} label="Kontaktperson">
                    <Input
                        id={ids.contactName}
                        value={values.contactName}
                        onChange={set("contactName")}
                        maxLength={200}
                        autoComplete="name"
                        className={inputClass}
                    />
                </Field>
                <Field id={ids.contactEmail} label="E-post">
                    <Input
                        id={ids.contactEmail}
                        type="email"
                        value={values.contactEmail}
                        onChange={set("contactEmail")}
                        maxLength={320}
                        autoComplete="email"
                        className={inputClass}
                    />
                </Field>
                <Field id={ids.phone} label="Telefon" optional>
                    <Input
                        id={ids.phone}
                        type="tel"
                        value={values.phone}
                        onChange={set("phone")}
                        maxLength={30}
                        autoComplete="tel"
                        className={inputClass}
                    />
                </Field>
                <Field
                    id={ids.participants}
                    label="Hvor mange deltakere?"
                    optional
                >
                    <Input
                        id={ids.participants}
                        value={values.participants}
                        onChange={set("participants")}
                        maxLength={100}
                        className={inputClass}
                    />
                </Field>
            </div>
            <CheckboxField checked={hasOffice} onCheckedChange={setHasOffice}>
                Vi har kontor i Trondheim som studentene kan besøke
            </CheckboxField>
            <Field id={ids.about} label="Om bedriften">
                <Textarea
                    id={ids.about}
                    value={values.about}
                    onChange={set("about")}
                    maxLength={5000}
                    rows={4}
                    className={textareaClass}
                />
            </Field>
            <CheckboxGroup
                legend="Hva ønsker dere?"
                options={EVENT_TYPES}
                value={eventTypes}
                onChange={setEventTypes}
            />
            <CheckboxGroup
                legend="Når passer det?"
                options={semesterOptions}
                value={semesters}
                onChange={setSemesters}
            />
            <CheckboxGroup
                legend="Hvilke trinn vil dere nå?"
                options={CLASS_LEVELS}
                value={classLevels}
                onChange={setClassLevels}
                optional
            />
            <Field
                id={ids.themes}
                label="Temaer dere kan snakke om"
                optional
                hint="Skill med komma."
            >
                <Input
                    id={ids.themes}
                    value={values.themes}
                    onChange={set("themes")}
                    maxLength={1000}
                    className={inputClass}
                />
            </Field>
            <Field id={ids.comment} label="Noe mer vi bør vite?" optional>
                <Textarea
                    id={ids.comment}
                    value={values.comment}
                    onChange={set("comment")}
                    maxLength={5000}
                    rows={4}
                    className={textareaClass}
                />
            </Field>
            <div className="flex flex-wrap items-center gap-5">
                <SubmitButton status={status}>Send henvendelse</SubmitButton>
            </div>
            <FormFeedback
                status={status}
                sent="Takk! Bedriftskomiteen tar kontakt så snart de kan."
            />
        </form>
    );
}
