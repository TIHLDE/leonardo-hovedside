import { Link } from "@tanstack/react-router";
import { cn } from "@leonardo/ui/utils";
import { LogoArrow } from "#/components/site/logo-mark";
import type { components } from "@leonardo/sdk";
import { Quote } from "#/components/overhort/quote";
import { MonaLisaEyes } from "./mona-lisa-eyes";
import { SectionHeading } from "./section-heading";
import { SendInnMarquee } from "./send-inn-marquee";

type OverheardQuote = components["schemas"]["OverheardQuote"];

export const LANDING_QUOTE_COUNT = 4;

const QUOTE_PLACEMENT = [
    "lg:left-74.75 lg:top-115.75 motion-safe:animate-bob-down",
    "lg:left-163.25 lg:top-150.75 motion-safe:animate-bob-up",
    "lg:left-278.5 lg:top-132.75 motion-safe:animate-bob-diagonal",
    "lg:left-74 lg:top-196.75 motion-safe:animate-bob-right",
];

export function OverhortSection({ quotes }: { quotes: OverheardQuote[] }) {
    return (
        <section aria-label="Overhørt" className="graph-paper overflow-hidden">
            <SendInnMarquee className="border-ink/50 shadow-pink" />
            <div className="relative mx-auto flex max-w-360 flex-col gap-12 px-4 py-16 lg:block lg:h-234.75 lg:p-0">
                <SectionHeading
                    to="/overhort"
                    className="text-ink display-shadow-leo-pink-600 lg:absolute lg:top-20 lg:left-11"
                >
                    Overhørt
                </SectionHeading>
                <div className="flex flex-col items-center text-center lg:absolute lg:top-59.25 lg:left-9.5 lg:w-125.5">
                    <p className="font-mono text-xl font-medium">
                        SEND INN SLADDER OG SITATER!
                    </p>
                    <Link
                        to="/overhort"
                        className="mt-6 text-xl font-bold text-highlight italic underline-offset-4 hover:underline"
                    >
                        SEND INN
                    </Link>
                </div>
                <MonaLisaEyes className="w-full lg:absolute lg:top-34.75 lg:left-161.5 lg:w-179" />
                {quotes.length > 0 ? (
                    <ul className="flex flex-col items-center gap-10">
                        {quotes
                            .slice(0, LANDING_QUOTE_COUNT)
                            .map((quote, index) => (
                                <li
                                    key={quote.id}
                                    className={cn(
                                        "w-85.5 max-w-full lg:absolute lg:-translate-x-1/2",
                                        QUOTE_PLACEMENT[index],
                                    )}
                                >
                                    <Quote quote={quote} className="text-sm" />
                                </li>
                            ))}
                    </ul>
                ) : null}
                <Link
                    to="/overhort"
                    className="group flex items-center gap-6 self-center font-mono text-3xl italic lg:absolute lg:top-203.5 lg:left-251.75"
                >
                    LES MER
                    <LogoArrow className="text-leo-blue-500" />
                </Link>
            </div>
            <SendInnMarquee className="border-leo-pink-500 shadow-strip-soft" />
        </section>
    );
}
