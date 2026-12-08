import { cn } from "@leonardo/ui/utils";

export function CompanyLogo({
    src,
    alt,
    company,
    className,
}: {
    src: string | null;
    alt: string | null;
    company: string;
    className?: string;
}) {
    return (
        <div
            className={cn(
                "grid shrink-0 place-items-center overflow-hidden border-2 border-ink bg-white",
                className,
            )}
        >
            {src ? (
                <img
                    src={src}
                    alt={alt ?? company}
                    width={112}
                    height={112}
                    loading="lazy"
                    className="size-full object-contain p-2"
                />
            ) : (
                <span
                    aria-hidden
                    className="text-display text-3xl text-leo-blue-500"
                >
                    {company.trim().charAt(0)}
                </span>
            )}
        </div>
    );
}
