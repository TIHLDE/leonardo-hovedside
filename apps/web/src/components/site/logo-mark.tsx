import { cn } from "@leonardo/ui/utils";

export function LogoMark({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 27.0609 27.0881"
            aria-hidden="true"
            className={cn("fill-current", className)}
        >
            <rect x="17.7125" y="0.0272" width="9.3483" height="9.4296" />
            <g
                data-slot="logo-l"
                className="transition-transform duration-200 ease-out"
            >
                <rect x="0.0686" y="17.7128" width="26.9183" height="9.3068" />
                <rect x="0.0686" y="0" width="9.3237" height="17.7128" />
            </g>
        </svg>
    );
}

export function LogoArrow({ className }: { className?: string }) {
    return (
        <LogoMark
            className={cn(
                "size-7 rotate-arrow-right group-hover:[&_[data-slot=logo-l]]:-translate-x-0.75 group-hover:[&_[data-slot=logo-l]]:translate-y-0.75 motion-reduce:[&_[data-slot=logo-l]]:transition-none",
                className,
            )}
        />
    );
}
