import { Link } from "@tanstack/react-router";
import { cn } from "@leonardo/ui/utils";

const REPEAT = 12;

export function SendInnMarquee({ className }: { className?: string }) {
    const items = Array.from({ length: REPEAT }, (_, index) => index);
    return (
        <Link
            to="/overhort"
            aria-label="Send inn til Overhørt"
            className={cn(
                "relative z-10 block overflow-hidden border bg-background py-4.5",
                className,
            )}
        >
            <div
                aria-hidden="true"
                className="flex w-max motion-safe:animate-marquee"
            >
                {[0, 1].map((copy) => (
                    <ul key={copy} className="flex shrink-0 gap-11.75 pr-11.75">
                        {items.map((index) => (
                            <li
                                key={index}
                                className="text-3xl font-bold tracking-nav whitespace-nowrap text-leo-pink-500 italic"
                            >
                                SEND INN
                            </li>
                        ))}
                    </ul>
                ))}
            </div>
        </Link>
    );
}
