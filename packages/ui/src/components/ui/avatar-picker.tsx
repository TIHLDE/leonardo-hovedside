"use client";

import * as React from "react";
import { ImageUp } from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "#/components/ui/avatar";
import { cn } from "#/lib/utils";

export interface AvatarPickerProps {
    controlRef?: React.Ref<AvatarPickerHandle>;
    src?: string | null;
    alt?: string;
    fallback?: React.ReactNode;
    onSelect: (file: File | undefined) => void;
    disabled?: boolean;
    labels?: Partial<AvatarPickerLabels>;
    className?: string;
}

export type AvatarPickerLabels = {
    change: string;
    upload: string;
    overlay: string;
};

const defaultLabels: AvatarPickerLabels = {
    change: "Bytt bilde",
    upload: "Last opp bilde",
    overlay: "Bytt",
};

export type AvatarPickerHandle = {
    open: () => void;
};

export function AvatarPicker({
    controlRef,
    src,
    alt = "",
    fallback,
    onSelect,
    disabled,
    labels: userLabels,
    className,
}: AvatarPickerProps) {
    const labels = { ...defaultLabels, ...userLabels };
    const inputRef = React.useRef<HTMLInputElement>(null);
    const [isDragging, setIsDragging] = React.useState(false);

    React.useImperativeHandle(controlRef, () => ({
        open: () => inputRef.current?.click(),
    }));

    return (
        <>
            <button
                type="button"
                disabled={disabled}
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                    event.preventDefault();
                    setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                    event.preventDefault();
                    setIsDragging(false);
                    if (!disabled) onSelect(event.dataTransfer.files[0]);
                }}
                aria-label={src ? labels.change : labels.upload}
                className="group relative shrink-0 rounded-full ring-ring/50 focus-visible:ring-3 focus-visible:outline-none disabled:opacity-50"
            >
                <Avatar
                    className={cn(
                        "size-20",
                        isDragging && "ring-2 ring-primary",
                        !src &&
                            "border-2 border-dashed border-muted-foreground/40",
                        className,
                    )}
                >
                    {src ? <AvatarImage src={src} alt={alt} /> : null}
                    <AvatarFallback className="text-xl">
                        {fallback}
                    </AvatarFallback>
                </Avatar>
                <span
                    aria-hidden
                    className={cn(
                        "absolute inset-0 flex flex-col items-center justify-center gap-1 rounded-full bg-black/55 text-xs font-medium text-white transition-opacity",
                        "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
                        isDragging && "opacity-100",
                        disabled && "hidden",
                    )}
                >
                    <ImageUp className="size-5" />
                    {labels.overlay}
                </span>
            </button>
            <input
                ref={inputRef}
                type="file"
                accept="image/*,.heic,.heif"
                className="sr-only"
                disabled={disabled}
                onChange={(event) => {
                    onSelect(event.target.files?.[0]);
                    event.target.value = "";
                }}
            />
        </>
    );
}
