import React from "react";
import { CtaButton, EmailLayout, Paragraph, Title } from "../components/layout";

export interface AccountApprovedEmailProps {
    name: string;
    loginUrl: string;
    logoUrl: string;
}

export const AccountApprovedEmail = ({
    name,
    loginUrl,
    logoUrl,
}: AccountApprovedEmailProps) => (
    <EmailLayout
        preview="Nå kan du melde deg på arrangementer på industrielldesign.no."
        logoUrl={logoUrl}
    >
        <Title>Brukeren din er godkjent</Title>
        <Paragraph>
            Hei {name}! En administrator har godkjent brukeren din på
            industrielldesign.no.
        </Paragraph>
        <Paragraph>
            Nå kan du melde deg på arrangementer og se sidene som er forbeholdt
            medlemmer.
        </Paragraph>
        <CtaButton href={loginUrl}>Logg inn</CtaButton>
    </EmailLayout>
);

AccountApprovedEmail.PreviewProps = {
    name: "Ola Nordmann",
    loginUrl: "https://industrielldesign.no/logg-inn",
    logoUrl: "https://industrielldesign.no/logo512.png",
} satisfies AccountApprovedEmailProps;

export default AccountApprovedEmail;
