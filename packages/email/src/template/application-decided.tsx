import React from "react";
import {
    Callout,
    CtaButton,
    EmailLayout,
    Paragraph,
    Title,
} from "../components/layout";

export interface ApplicationDecidedEmailProps {
    typeLabel: string;
    statusLabel: string;
    approved: boolean;
    message?: string;
    applicationsUrl: string;
    logoUrl: string;
}

export const ApplicationDecidedEmail = ({
    typeLabel,
    statusLabel,
    approved,
    message,
    applicationsUrl,
    logoUrl,
}: ApplicationDecidedEmailProps) => (
    <EmailLayout
        preview={
            approved
                ? "Søknaden din er godkjent."
                : "Søknaden din ble dessverre ikke innvilget."
        }
        logoUrl={logoUrl}
    >
        <Title>
            {typeLabel} er {statusLabel.toLowerCase()}
        </Title>
        <Paragraph>
            {approved
                ? "Søknaden din er godkjent."
                : "Søknaden din ble dessverre ikke innvilget."}
        </Paragraph>
        {message && <Callout label="Melding fra behandler">{message}</Callout>}
        <CtaButton href={applicationsUrl}>Se mine søknader</CtaButton>
    </EmailLayout>
);

ApplicationDecidedEmail.PreviewProps = {
    typeLabel: "Utlegg",
    statusLabel: "Godkjent",
    approved: true,
    message: "Pengene blir overført innen fem virkedager.",
    applicationsUrl: "https://industrielldesign.no/profil/soknader",
    logoUrl: "https://industrielldesign.no/logo512.png",
} satisfies ApplicationDecidedEmailProps;

export default ApplicationDecidedEmail;
