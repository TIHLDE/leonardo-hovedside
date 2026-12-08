import type { ComponentProps, ReactNode } from "react";

import { cn } from "#/lib/utils";

export type MarkdownContentProps = ComponentProps<"div"> & {
    children?: ReactNode;
};

export function MarkdownContent({
    className,
    children,
    ...rest
}: MarkdownContentProps) {
    return (
        <div
            data-slot="markdown-content"
            className={cn(
                "prose prose-sm max-w-none",
                "wrap-anywhere [&_pre]:overflow-x-auto [&_table]:block [&_table]:w-full [&_table]:overflow-x-auto",
                "[&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-32",
                "[&_.ProseMirror>:first-child]:mt-0 [&_.ProseMirror>:last-child]:mb-0",
                "[&_p[data-spacer]]:my-0 [&_p[data-spacer]]:h-2",
                "[&_h1]:mb-3.5 [&_h2]:mb-3 [&_h3]:mb-2.5 [&_h4]:mb-2 [&_h5]:mb-1.5 [&_h6]:mb-1",
                "[&_h1+*]:mt-0 [&_h2+*]:mt-0 [&_h3+*]:mt-0 [&_h4+*]:mt-0 [&_h5+*]:mt-0 [&_h6+*]:mt-0",
                "[&_.spelling-error]:[text-decoration:underline_wavy_var(--color-destructive)] [&_.spelling-error]:[text-underline-offset:0.2em] [&_.spelling-error]:[text-decoration-skip-ink:none]",
                className,
            )}
            {...rest}
        >
            {children}
        </div>
    );
}
