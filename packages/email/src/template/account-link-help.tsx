import { Link } from "@react-email/components";
import React from "react";
import {
    Callout,
    DetailList,
    EmailLayout,
    Paragraph,
    Title,
} from "../components/layout";
import { colors } from "../components/theme";

export interface AccountLinkHelpEmailProps {
    feideName: string;
    feideUsername?: string;
    contactEmail: string;
    note?: string;
    logoUrl: string;
}

export const AccountLinkHelpEmail = ({
    feideName = "Ola Nordmann",
    feideUsername,
    contactEmail = "ola@example.com",
    note,
    logoUrl,
}: AccountLinkHelpEmailProps) => {
    const rows = [
        { label: "Navn fra Feide", value: feideName },
        {
            label: "Svar dem på",
            value: (
                <Link
                    href={`mailto:${contactEmail}`}
                    style={{ color: colors.brand }}
                >
                    {contactEmail}
                </Link>
            ),
        },
        ...(feideUsername
            ? [{ label: "NTNU-brukernavn", value: feideUsername }]
            : []),
    ];

    return (
        <EmailLayout
            preview={`${feideName} trenger hjelp med å koble Feide til den gamle brukeren.`}
            logoUrl={logoUrl}
        >
            <Title>
                {feideName} får ikke koblet Feide til den gamle brukeren
            </Title>
            <DetailList rows={rows} />
            {note && <Callout label="De husker">{note}</Callout>}
            <Paragraph>
                Finn den gamle brukeren i admin og sett brukernavnet til
                NTNU-brukernavnet over. Da kobles kontoene neste gang de logger
                inn med Feide.
            </Paragraph>
        </EmailLayout>
    );
};

AccountLinkHelpEmail.PreviewProps = {
    feideName: "Ola Nordmann",
    feideUsername: "olanor",
    contactEmail: "ola@example.com",
    note: "Jeg registrerte meg med en gammel Gmail-adresse i 2021.",
    logoUrl: "https://industrielldesign.no/logo512.png",
} satisfies AccountLinkHelpEmailProps;

export default AccountLinkHelpEmail;
