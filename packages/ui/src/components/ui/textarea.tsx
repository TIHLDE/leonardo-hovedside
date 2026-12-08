import * as React from "react";

import { cn } from "#/lib/utils";

function Textarea({
    className,
    variant = "default",
    ...props
}: React.ComponentProps<"textarea"> & { variant?: "default" | "contrast" }) {
    return (
        <textarea
            data-slot="textarea"
            data-gramm="false"
            data-gramm_editor="false"
            data-enable-grammarly="false"
            className={cn(
                "flex field-sizing-content min-h-16 w-full rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40",
                variant === "contrast" &&
                    "border-foreground/50 focus-visible:ring-ring focus-visible:aria-invalid:ring-destructive dark:aria-invalid:border-destructive dark:focus-visible:aria-invalid:ring-destructive",
                className,
            )}
            {...props}
        />
    );
}

export { Textarea };
