export function SponsorStrip() {
    return (
        <section
            aria-label="Hovedsamarbeidspartner og sponsor"
            className="relative z-10 border-y border-ink bg-background shadow-strip"
        >
            <div className="mx-auto flex max-w-360 flex-col items-center gap-6 px-6 py-4.5 md:flex-row md:gap-32 md:pl-64">
                <p className="text-xs text-foreground">
                    Hovedsamarbeidspartner og sponsor
                </p>
                <ul className="flex items-center gap-12 md:gap-32">
                    <li>
                        <img
                            src="/figma/sponsor-kantega-dark.png"
                            alt="Kantega"
                            width={199}
                            height={83}
                            className="h-14 w-auto opacity-90 md:h-20.75"
                        />
                    </li>
                    <li>
                        <img
                            src="/figma/sponsor-afag-dark.png"
                            alt="Arkitektenes fagforbund"
                            width={266}
                            height={77}
                            className="h-12 w-44 object-cover object-left md:h-19.25 md:w-66.5"
                        />
                    </li>
                </ul>
            </div>
        </section>
    );
}
