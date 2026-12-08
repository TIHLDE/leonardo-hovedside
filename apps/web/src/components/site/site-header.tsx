import { Link } from "@tanstack/react-router";
import { UserIcon } from "lucide-react";
import { HEADER_NAV } from "#/lib/navigation";
import { SiteMenu } from "./site-menu";

export function SiteHeader() {
    return (
        <header className="sticky top-0 z-40 flex h-16 items-center justify-between bg-primary pr-5 pl-2 text-primary-foreground shadow-header">
            <Link
                to="/"
                aria-label="Leonardo, til forsiden"
                className="grid size-12 place-items-center"
            >
                <img src="/figma/logo-mark.svg" alt="" width={27} height={27} />
            </Link>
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
