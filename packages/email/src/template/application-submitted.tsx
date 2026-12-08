import React from "react";
import {
    CtaButton,
    DetailList,
    EmailLayout,
    Paragraph,
    Title,
} from "../components/layout";

export interface ApplicationSubmittedEmailProps {
    headline: string;
    typeLabel: string;
    submitterName: string;
    details: { label: string; value: string }[];
    dashboardUrl: string;
    logoUrl: string;
}

export const ApplicationSubmittedEmail = ({
    headline,
    typeLabel,
    submitterName,
    details,
    dashboardUrl,
    logoUrl,
}: ApplicationSubmittedEmailProps) => (
    <EmailLayout
        preview={`${submitterName} har sendt inn ${typeLabel.toLowerCase()}.`}
        logoUrl={logoUrl}
    >
        <Title>{headline}</Title>
        <Paragraph>
            <strong>{submitterName}</strong> har sendt inn{" "}
            {typeLabel.toLowerCase()}.
        </Paragraph>
        {details.length > 0 && <DetailList rows={details} />}
        <CtaButton href={dashboardUrl}>Se søknaden</CtaButton>
        <Paragraph muted>
            Alle detaljer og vedlegg ligger på nettsiden.
        </Paragraph>
    </EmailLayout>
);

ApplicationSubmittedEmail.PreviewProps = {
    headline: "Nytt utlegg til godkjenning",
    typeLabel: "Utlegg",
    submitterName: "Ola Nordmann",
    details: [
        { label: "Gruppe", value: "Index" },
        { label: "Beløp", value: "1 249,00 kr" },
        { label: "Dato", value: "12. november 2026" },
    ],
    dashboardUrl: "https://industrielldesign.no/admin/soknader/1",
    logoUrl: "https://industrielldesign.no/logo512.png",
} satisfies ApplicationSubmittedEmailProps;

export default ApplicationSubmittedEmail;
