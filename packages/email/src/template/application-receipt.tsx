import React from "react";
import {
    CtaButton,
    DetailList,
    EmailLayout,
    Paragraph,
    Title,
} from "../components/layout";

export interface ApplicationReceiptEmailProps {
    typeLabel: string;
    handlerLabel: string;
    details: { label: string; value: string }[];
    applicationsUrl: string;
    logoUrl: string;
}

export const ApplicationReceiptEmail = ({
    typeLabel,
    handlerLabel,
    details,
    applicationsUrl,
    logoUrl,
}: ApplicationReceiptEmailProps) => (
    <EmailLayout
        preview={`${typeLabel} er sendt til ${handlerLabel}.`}
        logoUrl={logoUrl}
    >
        <Title>Vi har mottatt søknaden din</Title>
        <Paragraph>
            {typeLabel} er sendt til {handlerLabel}. Du får beskjed når søknaden
            er behandlet.
        </Paragraph>
        {details.length > 0 && <DetailList rows={details} />}
        <CtaButton href={applicationsUrl}>Se mine søknader</CtaButton>
    </EmailLayout>
);

ApplicationReceiptEmail.PreviewProps = {
    typeLabel: "Utlegg",
    handlerLabel: "Økonomiansvarlig",
    details: [
        { label: "Gruppe", value: "Webba" },
        { label: "Beløp", value: "1 249,00 kr" },
        { label: "Dato", value: "12. november 2026" },
    ],
    applicationsUrl: "https://industrielldesign.no/profil/soknader",
    logoUrl: "https://industrielldesign.no/logo512.png",
} satisfies ApplicationReceiptEmailProps;

export default ApplicationReceiptEmail;
