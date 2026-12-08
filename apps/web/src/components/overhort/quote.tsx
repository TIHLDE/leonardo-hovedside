import type { components } from "@leonardo/sdk";
import { cn } from "@leonardo/ui/utils";

type OverheardQuote = components["schemas"]["OverheardQuote"];

export function Quote({
    quote,
    className,
}: {
    quote: OverheardQuote;
    className?: string;
}) {
    return (
        <figure className={cn("text-center font-mono", className)}>
            <blockquote className="wrap-break-word">{quote.text}</blockquote>
            {quote.saidBy ? (
                <figcaption className="mt-1">-{quote.saidBy}</figcaption>
            ) : null}
        </figure>
    );
}
