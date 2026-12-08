import { Link } from "@tanstack/react-router";
import type { components } from "@leonardo/sdk";
import { InstagramIcon, LinkedinIcon } from "lucide-react";
import { LogoArrow } from "#/components/site/logo-mark";
import { formatShortDate } from "#/lib/date";
import { SOCIAL_LINKS } from "#/lib/social";
import { SectionHeading } from "./section-heading";

type NewsListItem = components["schemas"]["NewsListItem"];

const SOCIAL_ICONS = {
    Instagram: InstagramIcon,
    LinkedIn: LinkedinIcon,
} as const;

export function NewsSection({
    latest,
}: {
    latest: NewsListItem | null | undefined;
}) {
    return (
        <section
            aria-label="Nyheter"
            className="bg-primary text-primary-foreground"
        >
            <div className="mx-auto flex max-w-360 flex-col gap-14 px-4 pt-16 pb-28 md:px-21 lg:flex-row lg:gap-20 lg:pr-48">
                <div className="flex flex-col items-center gap-10 lg:flex-1 lg:items-start">
                    <SectionHeading
                        to="/nyheter"
                        className="self-start display-shadow-leo-blue-800"
                    >
                        Nyheter
                    </SectionHeading>
                    <p className="max-w-109 text-center text-2xl italic md:text-3xl lg:mt-8 lg:self-center">
                        Siste nytt fra Leonardo får du også på sosiale medier!
                    </p>
                    <ul className="flex gap-21 lg:self-center">
                        {SOCIAL_LINKS.map(({ label, href }) => {
                            const Icon = SOCIAL_ICONS[label];
                            return (
                                <li key={label}>
                                    <a
                                        href={href}
                                        target="_blank"
                                        rel="noreferrer"
                                        aria-label={`Leonardo på ${label}`}
                                        className="grid h-15.5 w-16.25 place-items-center border border-primary-foreground transition-colors duration-150 hover:bg-primary-foreground hover:text-primary"
                                    >
                                        <Icon
                                            className="size-7"
                                            strokeWidth={1.5}
                                        />
                                    </a>
                                </li>
                            );
                        })}
                    </ul>
                    <Link
                        to="/nyheter"
                        className="group flex items-center gap-6 text-2xl font-bold italic md:text-3xl lg:self-center"
                    >
                        Les flere nyheter
                        <LogoArrow />
                    </Link>
                </div>
                <LatestNews latest={latest} />
            </div>
        </section>
    );
}

function LatestNews({ latest }: { latest: NewsListItem | null | undefined }) {
    if (latest === undefined) {
        return (
            <p className="self-center text-xl italic lg:w-128">
                Vi fikk ikke hentet nyhetene akkurat nå. Prøv igjen om litt.
            </p>
        );
    }
    if (latest === null) {
        return (
            <p className="self-center text-xl italic lg:w-128">
                Ingen nyheter ennå.
            </p>
        );
    }
    return (
        <Link
            to="/nyheter/$id"
            params={{ id: latest.id }}
            className="group flex flex-col gap-4 lg:mt-18 lg:w-128 lg:shrink-0"
        >
            <div className="aspect-512/361 overflow-hidden border border-primary-foreground shadow-card-soft">
                {latest.imageUrl ? (
                    <img
                        src={latest.imageUrl}
                        alt={latest.imageAlt ?? ""}
                        width={512}
                        height={361}
                        loading="lazy"
                        className="size-full object-cover"
                    />
                ) : null}
            </div>
            <div className="flex items-baseline justify-between gap-4 px-2">
                <h3 className="text-2xl font-bold italic group-hover:underline md:text-3xl">
                    {latest.title}
                </h3>
                <time
                    dateTime={latest.createdAt}
                    className="shrink-0 text-xl tracking-nav italic"
                >
                    {formatShortDate(latest.createdAt)}
                </time>
            </div>
            <p className="line-clamp-4 px-2 text-xl italic">{latest.header}</p>
        </Link>
    );
}
