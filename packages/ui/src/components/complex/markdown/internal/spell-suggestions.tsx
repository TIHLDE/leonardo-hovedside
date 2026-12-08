import { useEffect, useRef } from "react";

import { Button } from "#/components/ui/button";

import type { SpellcheckSelection } from "./spellcheck-extension";

export type SpellSuggestionsProps = {
    selection: SpellcheckSelection;
    container: HTMLElement | null;
    onApply: (replacement: string) => void;
    onDismiss: () => void;
};

export function SpellSuggestions({
    selection,
    container,
    onApply,
    onDismiss,
}: SpellSuggestionsProps) {
    const popupRef = useRef<HTMLDivElement>(null);
    const firstSuggestionRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        firstSuggestionRef.current?.focus({ preventScroll: true });
    }, []);

    useEffect(() => {
        function onPointerDown(event: PointerEvent) {
            if (!popupRef.current) return;
            if (popupRef.current.contains(event.target as globalThis.Node))
                return;
            onDismiss();
        }
        function onKeyDown(event: KeyboardEvent) {
            if (event.key === "Escape") onDismiss();
        }

        document.addEventListener("pointerdown", onPointerDown);
        document.addEventListener("keydown", onKeyDown);
        return () => {
            document.removeEventListener("pointerdown", onPointerDown);
            document.removeEventListener("keydown", onKeyDown);
        };
    }, [onDismiss]);

    const bounds = container?.getBoundingClientRect();
    const top = selection.rect.bottom - (bounds?.top ?? 0) + 4;
    const left = selection.rect.left - (bounds?.left ?? 0);

    return (
        <div
            ref={popupRef}
            role="dialog"
            aria-label={`Forslag for ${selection.word}`}
            style={{ top, left }}
            className="absolute z-50 flex w-56 flex-col gap-1 rounded-lg bg-popover p-1.5 text-sm text-popover-foreground shadow-md ring-1 ring-foreground/10"
        >
            <p className="px-1.5 pt-0.5 text-muted-foreground text-xs">
                «{selection.word}» står ikke i ordboka
            </p>

            {selection.suggestions.length === 0 ? (
                <p className="px-1.5 pb-0.5 text-muted-foreground text-xs">
                    Ordboka har ingen forslag.
                </p>
            ) : (
                selection.suggestions.map((suggestion, index) => (
                    <Button
                        key={suggestion}
                        ref={index === 0 ? firstSuggestionRef : undefined}
                        variant="ghost"
                        size="sm"
                        className="h-7 justify-start px-1.5 font-normal"
                        onClick={() => onApply(suggestion)}
                    >
                        {suggestion}
                    </Button>
                ))
            )}
        </div>
    );
}
