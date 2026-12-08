import { createFileRoute, Link } from "@tanstack/react-router";
import { CompanyForm } from "#/components/company/company-form";
import { FactList } from "#/components/site/fact-list";
import { PageHeading } from "#/components/site/page-heading";
import { ORG } from "#/lib/org";

export const Route = createFileRoute("/for-bedrifter")({
    head: () => ({
        meta: [
            { title: "For bedrifter · Leonardo" },
            {
                name: "description",
                content:
                    "Vil dere nå designstudentene på NTNU? Ta kontakt med Leonardo om bedpres, workshop, ekskursjon eller stillingsannonse.",
            },
        ],
    }),
    component: CompanyPage,
});

function CompanyPage() {
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex max-w-3xl flex-col gap-6">
                <PageHeading tone="blue">For bedrifter</PageHeading>
                <p className="text-xl md:text-2xl">
                    Vil dere nå designstudentene på NTNU? Leonardo hjelper
                    bedrifter med bedpres, workshops, ekskursjoner og
                    stillingsannonser.
                </p>
                <p className="text-lg">
                    Fyll ut skjemaet under, så tar bedriftskomiteen kontakt. Har
                    dere en ledig stilling, kan den legges ut under{" "}
                    <Link
                        to="/stillingsannonser"
                        className="text-link underline underline-offset-4 hover:text-primary"
                    >
                        stillingsannonser
                    </Link>
                    . Send den til bedriftskomiteen på e-post.
                </p>
                <FactList
                    facts={[
                        { label: "E-post", value: ORG.businessEmail },
                        { label: "Org.nr.", value: ORG.orgNumber },
                        {
                            label: "Adresse",
                            value: `${ORG.street}, ${ORG.postal}`,
                        },
                    ]}
                />
            </div>
            <section
                aria-labelledby="skjema"
                className="mt-14 max-w-4xl border-2 border-ink bg-background p-5 md:p-10"
            >
                <h2
                    id="skjema"
                    className="text-display text-3xl text-leo-blue-500 display-shadow-leo-blue-700"
                >
                    Interesseskjema
                </h2>
                <div className="mt-8">
                    <CompanyForm />
                </div>
            </section>
        </div>
    );
}
