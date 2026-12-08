import { createFileRoute } from "@tanstack/react-router";
import { LinkCard } from "#/components/about/link-card";
import { FactList } from "#/components/site/fact-list";
import { PageHeading } from "#/components/site/page-heading";
import { ORG } from "#/lib/org";
import { SOCIAL_LINKS } from "#/lib/social";

export const Route = createFileRoute("/om-leonardo/")({
    head: () => ({
        meta: [
            { title: "Om Leonardo · Leonardo" },
            {
                name: "description",
                content:
                    "Leonardo er linjeforeningen for industriell design ved NTNU, startet i 1994.",
            },
        ],
    }),
    component: AboutPage,
});

function AboutPage() {
    return (
        <div className="relative mx-auto w-full max-w-360 overflow-hidden px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <img
                src="/figma/vitruvian-man.png"
                alt=""
                width={598}
                height={598}
                className="pointer-events-none absolute top-10 -right-40 hidden size-149.5 max-w-none opacity-20 lg:block"
            />
            <div className="relative flex max-w-3xl flex-col gap-6">
                <PageHeading tone="blue">Om Leonardo</PageHeading>
                <p className="text-xl md:text-2xl">
                    Leonardo er linjeforeningen for industriell design ved NTNU.
                    Den ble startet i 1994 for å samle studentene på linja.
                </p>
                <p className="text-lg">
                    Klassene er små, og vi har et helt eget bygg. Det gjør
                    miljøet på design til noe helt for seg selv. Foreningen er
                    oppkalt etter Leonardo da Vinci, som var både kunstner og
                    ingeniør.
                </p>
                <p className="text-lg">
                    Alt i Leonardo drives av frivillige studenter. Styret har ni
                    verv, og i komiteene skjer alt fra Åretur og bedpres til
                    fester på Skiboli og fadderuka. Lurer du på noe, er det bare
                    å ta kontakt.
                </p>
            </div>

            <ul className="relative mt-14 grid grid-cols-1 gap-6 md:grid-cols-3">
                <li>
                    <LinkCard to="/om-leonardo/styret" title="Styret">
                        Hvem som sitter i styret, og hvem du kontakter om hva.
                    </LinkCard>
                </li>
                <li>
                    <LinkCard
                        to="/om-leonardo/komiteer"
                        title="Komitéer og undergrupper"
                    >
                        Komiteene som lager det som skjer, og gruppene du kan
                        bli med i.
                    </LinkCard>
                </li>
                <li>
                    <LinkCard to="/for-bedrifter" title="For bedrifter">
                        Bedpres, workshop eller annonse? Her tar bedrifter
                        kontakt.
                    </LinkCard>
                </li>
            </ul>

            <section
                aria-labelledby="kontakt"
                className="relative mt-18 max-w-3xl"
            >
                <h2
                    id="kontakt"
                    className="text-display text-3xl text-leo-blue-500 display-shadow-leo-blue-700"
                >
                    Kontakt
                </h2>
                <div className="mt-6">
                    <FactList
                        facts={[
                            { label: "Org.nr.", value: ORG.orgNumber },
                            {
                                label: "Adresse",
                                value: `${ORG.street}, ${ORG.postal}`,
                            },
                            { label: "E-post", value: ORG.email },
                        ]}
                    />
                </div>
                <ul className="mt-6 flex gap-6 text-lg">
                    {SOCIAL_LINKS.map((link) => (
                        <li key={link.href}>
                            <a
                                href={link.href}
                                target="_blank"
                                rel="noreferrer"
                                className="underline underline-offset-4 hover:text-primary"
                            >
                                {link.label}
                            </a>
                        </li>
                    ))}
                </ul>
            </section>
        </div>
    );
}
