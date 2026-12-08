import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "#/components/site/page-heading";
import { ReportForm } from "#/components/report/report-form";
import { ORG } from "#/lib/org";

export const Route = createFileRoute("/si-fra")({
    head: () => ({
        meta: [
            { title: "Si fra · Leonardo" },
            {
                name: "description",
                content:
                    "Har du opplevd noe ugreit i Leonardo? Si fra, anonymt hvis du vil.",
            },
        ],
    }),
    component: ReportPage,
});

function ReportPage() {
    return (
        <div className="mx-auto w-full max-w-360 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex flex-col gap-12 lg:flex-row lg:gap-18">
                <div className="flex max-w-xl flex-col gap-6 lg:flex-1">
                    <PageHeading>Si fra!</PageHeading>
                    <p className="text-xl md:text-2xl">
                        Har du opplevd noe ugreit, eller vil du ta opp noe?
                        Leonardo skal være en trygg forening for alle, og vi vil
                        gjerne høre fra deg.
                    </p>
                    <h2 className="text-xl font-bold italic">
                        Hvem leser meldingen?
                    </h2>
                    <p className="text-lg">
                        Leder og tillitsvalgt er varslingsorganet. De leser
                        meldingen, vurderer saken og tar kontakt om hva som
                        skjer videre, hvis du har skrevet hvordan de kan nå deg.
                    </p>
                    <p className="text-lg">
                        Begge har taushetsplikt. Er en av dem selv part i saken,
                        tas vedkommende ut og erstattes av et annet styremedlem
                        eller et tidligere styremedlem.
                    </p>
                    <p className="text-lg">
                        Du kan også sende e-post til{" "}
                        <a
                            href={`mailto:${ORG.whistleblowingEmail}`}
                            className="text-link underline underline-offset-4 hover:text-primary"
                        >
                            {ORG.whistleblowingEmail}
                        </a>
                        .
                    </p>
                </div>
                <div className="border-2 border-ink bg-background p-5 md:p-8 lg:mt-24 lg:w-xl lg:shrink-0">
                    <ReportForm />
                </div>
            </div>
        </div>
    );
}
