import { Link } from "@tanstack/react-router";

export function SiteFooter() {
    return (
        <footer className="bg-leo-blue-800 px-6 pt-22 pb-18 text-primary-foreground lg:px-0">
            <div className="mx-auto flex max-w-360 flex-col items-center gap-14 lg:flex-row lg:items-end lg:justify-between lg:pr-16.75 lg:pl-23.5">
                <div className="flex flex-col items-center gap-5 text-center lg:w-113.75">
                    <p className="text-3xl tracking-tight italic">
                        Har du opplevd noe ugreit?
                    </p>
                    <Link
                        to="/si-fra"
                        className="flex h-15 w-54.25 items-center justify-center rounded-pill bg-background text-3xl tracking-cta text-ink shadow-raised transition-transform duration-150 ease-out hover:-translate-y-0.5 active:translate-y-px"
                    >
                        si fra!
                    </Link>
                </div>
                <ul
                    aria-label="Samarbeidspartnere"
                    className="flex flex-col items-center gap-10 sm:flex-row sm:gap-17.25"
                >
                    <li>
                        <img
                            src="/figma/sponsor-kantega.png"
                            alt="Kantega"
                            width={191}
                            height={80}
                            className="h-20 w-47.75 object-cover"
                        />
                    </li>
                    <li>
                        <img
                            src="/figma/sponsor-afag.png"
                            alt="Arkitektenes fagforbund"
                            width={320}
                            height={56}
                            className="h-14 w-80 object-cover"
                        />
                    </li>
                </ul>
            </div>
            <img
                src="/figma/leonardo-wordmark.png"
                alt="Leonardo"
                width={335}
                height={40}
                className="mx-auto mt-29 h-10 w-83.75 max-w-full object-contain"
            />
        </footer>
    );
}
