import { createFileRoute } from "@tanstack/react-router";
import { PageHeading } from "#/components/site/page-heading";

const RULES: { title: string; text: string }[] = [
    {
        title: "Påmelding er bindende",
        text: "Meld deg av før avmeldingsfristen hvis du ikke kan komme. Da går plassen til den første på ventelista.",
    },
    {
        title: "Sen avmelding gir én prikk",
        text: "Melder du deg av etter fristen på et arrangement som gir prikker, får du én prikk.",
    },
    {
        title: "Å ikke møte opp gir to prikker",
        text: "Står du på lista og ikke kommer, får du to prikker når arrangøren har sjekket inn de som kom.",
    },
    {
        title: "Prikker gir ventetid",
        text: "Med én prikk må du vente tre timer etter at påmeldingen åpner. Med to eller flere må du vente tolv timer. Med tre eller flere havner du bak de andre i køen.",
    },
    {
        title: "Prikker varer i 20 dager",
        text: "Dagene telles ikke om sommeren (10. mai til 15. august) og i juleferien (29. november til 9. januar).",
    },
    {
        title: "Betalte arrangementer",
        text: "Får du plass, må du betale innen fristen. Ellers går plassen videre. En betalt plass kan du ikke melde deg av selv. Betalte arrangementer gir ikke prikker.",
    },
];

export const Route = createFileRoute("/arrangementsregler")({
    head: () => ({
        meta: [
            { title: "Arrangementsregler · Leonardo" },
            {
                name: "description",
                content:
                    "Reglene for påmelding, avmelding og prikker på arrangementer i Leonardo.",
            },
        ],
    }),
    component: RulesPage,
});

function RulesPage() {
    return (
        <div className="mx-auto flex w-full max-w-360 flex-col gap-10 px-4 pt-16 pb-30 md:px-18 md:pt-19">
            <div className="flex max-w-3xl flex-col gap-6">
                <PageHeading>Arrangements&shy;regler</PageHeading>
                <p className="text-xl md:text-2xl">
                    Reglene sørger for at plassene går til dem som faktisk
                    kommer. Du godtar dem før første påmelding.
                </p>
            </div>
            <ol className="grid max-w-5xl gap-6 md:grid-cols-2">
                {RULES.map((rule, index) => (
                    <li
                        key={rule.title}
                        className="flex flex-col gap-2 border-2 border-ink p-6"
                    >
                        <span className="text-sm font-bold">{index + 1}</span>
                        <h2 className="text-xl font-bold italic">
                            {rule.title}
                        </h2>
                        <p className="text-lg">{rule.text}</p>
                    </li>
                ))}
            </ol>
        </div>
    );
}
