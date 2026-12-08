"use client";

import * as React from "react";

import { cn } from "#/lib/utils";

export type ImagePresetDefinition = {
    label: string;
    hint: string;
    aspectClassName: string | null;
    fit: "cover" | "contain";
    recommended: { width: number; height: number } | null;
};

export const IMAGE_PRESETS = {
    "cover-wide": {
        label: "Bredt forsidebilde",
        hint: "Vises i 21:9 på kort og øverst på siden. Alt utenfor rammen blir beskåret.",
        aspectClassName: "aspect-[21/9]",
        fit: "cover",
        recommended: { width: 1680, height: 720 },
    },
    "cover-video": {
        label: "Forsidebilde 16:9",
        hint: "Vises i 16:9. Alt utenfor rammen blir beskåret.",
        aspectClassName: "aspect-video",
        fit: "cover",
        recommended: { width: 1600, height: 900 },
    },
    "cover-portrait": {
        label: "Forsidebilde i høydeformat",
        hint: "Vises i 3:4, som en bladforside. Alt utenfor rammen blir beskåret.",
        aspectClassName: "aspect-[3/4]",
        fit: "cover",
        recommended: { width: 1200, height: 1600 },
    },
    avatar: {
        label: "Kvadratisk bilde",
        hint: "Vises kvadratisk, ofte i en sirkel. Hold motivet midt i bildet.",
        aspectClassName: "aspect-square",
        fit: "cover",
        recommended: { width: 512, height: 512 },
    },
    natural: {
        label: "Bilde",
        hint: "Vises i sitt eget format, uten beskjæring.",
        aspectClassName: null,
        fit: "contain",
        recommended: null,
    },
} as const satisfies Record<string, ImagePresetDefinition>;

export type ImagePresetName = keyof typeof IMAGE_PRESETS;

export function getImagePreset(name: ImagePresetName): ImagePresetDefinition {
    return IMAGE_PRESETS[name];
}

export interface ImagePresetFrameProps extends Omit<
    React.ComponentProps<"img">,
    "children"
> {
    preset: ImagePresetName;
    fallback?: React.ReactNode;
    overlay?: React.ReactNode;
    containerClassName?: string;
}

export function ImagePresetFrame({
    preset,
    src,
    alt = "",
    fallback,
    overlay,
    className,
    containerClassName,
    ...rest
}: ImagePresetFrameProps) {
    const { aspectClassName, fit } = IMAGE_PRESETS[preset];

    return (
        <div
            className={cn(
                "relative w-full overflow-hidden rounded-lg bg-muted",
                aspectClassName,
                containerClassName,
            )}
        >
            {src ? (
                <img
                    {...rest}
                    src={src}
                    alt={alt}
                    className={cn(
                        aspectClassName
                            ? "absolute inset-0 size-full"
                            : "block h-auto w-full",
                        fit === "cover" ? "object-cover" : "object-contain",
                        className,
                    )}
                />
            ) : (
                <div
                    className={cn(
                        "flex items-center justify-center text-sm text-muted-foreground",
                        aspectClassName ? "absolute inset-0" : "py-10",
                    )}
                >
                    {fallback}
                </div>
            )}
            {overlay}
        </div>
    );
}
