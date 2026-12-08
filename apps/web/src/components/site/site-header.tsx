import { Link, useLocation } from "@tanstack/react-router";
import { UserIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@leonardo/ui/utils";
import { HEADER_NAV } from "#/lib/navigation";
import { LogoMark } from "./logo-mark";
import { SiteMenu } from "./site-menu";

function useHasScrolled() {
    const [scrolled, setScrolled] = useState(false);
    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 0);
        update();
        window.addEventListener("scroll", update, { passive: true });
        return () => window.removeEventListener("scroll", update);
    }, []);
    return scrolled;
}

function HeaderLogo() {
    const onLanding = useLocation({
        select: (location) => location.pathname === "/",
    });
    const scrolled = useHasScrolled();
    const asArrow = onLanding && scrolled;
    const mark = (
        <LogoMark
            className={cn(
                "size-6.75 transition-transform duration-300 ease-out motion-reduce:transition-none",
                asArrow && "rotate-arrow-up",
            )}
        />
    );

    if (asArrow) {
        return (
            <button
                type="button"
                aria-label="Til toppen"
                onClick={() =>
                    window.scrollTo({
                        top: 0,
                        behavior: window.matchMedia(
                            "(prefers-reduced-motion: reduce)",
                        ).matches
                            ? "auto"
                            : "smooth",
                    })
                }
                className="grid size-12 place-items-center"
            >
                {mark}
            </button>
        );
    }
    return (
        <Link
            to="/"
            aria-label="Leonardo, til forsiden"
            className="grid size-12 place-items-center"
        >
            {mark}
        </Link>
    );
}

export function SiteHeader() {
    return (
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-primary pr-5 pl-2 text-primary-foreground shadow-header">
            <HeaderLogo />
            <div className="flex items-center gap-11">
                <nav aria-label="Hovedmeny" className="hidden lg:block">
                    <ul className="flex items-center gap-25">
                        {HEADER_NAV.map((item) => (
                            <li key={item.to}>
                                <Link
                                    to={item.to}
                                    className="text-sm font-bold tracking-nav uppercase underline-offset-4 hover:underline data-[status=active]:underline"
                                >
                                    {item.label}
                                </Link>
                            </li>
                        ))}
                    </ul>
                </nav>
                <SiteMenu />
                <Link
                    to="/login"
                    aria-label="Logg inn"
                    className="grid size-7 place-items-center"
                >
                    <UserIcon className="size-6" strokeWidth={2} />
                </Link>
            </div>
        </header>
    );
}
