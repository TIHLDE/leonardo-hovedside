"use client";

import * as React from "react";
import { clamp as clampNumber } from "es-toolkit";
import { Minus, Plus, RotateCcw } from "lucide-react";

import { Button } from "#/components/ui/button";
import { Slider } from "#/components/ui/slider";
import { Spinner } from "#/components/ui/spinner";
import { cn } from "#/lib/utils";

const DEFAULT_OUTPUT_SIZE = 512;
const MAX_ZOOM = 4;
const KEYBOARD_STEP = 12;

export type AvatarCropperLabels = {
    instructions: string;
    zoomLabel: string;
    zoomOut: string;
    zoomIn: string;
    reset: string;
    cropRegion: string;
    loading: string;
    failed: string;
};

const defaultLabels: AvatarCropperLabels = {
    instructions: "Dra for å flytte bildet, og bruk glidebryteren for å zoome.",
    zoomLabel: "Zoom",
    zoomOut: "Zoom ut",
    zoomIn: "Zoom inn",
    reset: "Tilbakestill",
    cropRegion: "Beskjæring av profilbilde",
    loading: "Laster bilde …",
    failed: "Fikk ikke åpnet bildet. Prøv en annen fil.",
};

export type AvatarCropperHandle = {
    getCroppedFile: () => Promise<File | null>;
};

export interface AvatarCropperProps {
    controlRef?: React.Ref<AvatarCropperHandle>;
    file: File;
    outputSize?: number;
    onReadyChange?: (ready: boolean) => void;
    labels?: Partial<AvatarCropperLabels>;
    className?: string;
}

type Transform = {
    scale: number;
    x: number;
    y: number;
};

export function AvatarCropper({
    controlRef,
    file,
    outputSize = DEFAULT_OUTPUT_SIZE,
    onReadyChange,
    labels: userLabels,
    className,
}: AvatarCropperProps) {
    const labels = React.useMemo(
        () => ({ ...defaultLabels, ...userLabels }),
        [userLabels],
    );

    const boxRef = React.useRef<HTMLDivElement>(null);
    const imageRef = React.useRef<HTMLImageElement | null>(null);
    const pointersRef = React.useRef(
        new Map<number, { x: number; y: number }>(),
    );
    const pinchRef = React.useRef<{ distance: number; scale: number } | null>(
        null,
    );

    const [objectUrl, setObjectUrl] = React.useState<string | null>(null);
    const [natural, setNatural] = React.useState<{
        width: number;
        height: number;
    } | null>(null);
    const [failed, setFailed] = React.useState(false);
    const [boxSize, setBoxSize] = React.useState(0);
    const [transform, setTransform] = React.useState<Transform>({
        scale: 1,
        x: 0,
        y: 0,
    });

    React.useEffect(() => {
        const url = URL.createObjectURL(file);
        setObjectUrl(url);
        setNatural(null);
        setFailed(false);
        return () => URL.revokeObjectURL(url);
    }, [file]);

    React.useEffect(() => {
        const element = boxRef.current;
        if (!element) return;

        const observer = new ResizeObserver(([entry]) => {
            const width = entry?.contentRect.width ?? 0;
            setBoxSize(width);
        });
        observer.observe(element);
        setBoxSize(element.getBoundingClientRect().width);

        return () => observer.disconnect();
    }, []);

    const isReady = natural !== null && boxSize > 0 && !failed;

    React.useEffect(() => {
        onReadyChange?.(isReady);
    }, [isReady, onReadyChange]);

    const minScale = React.useMemo(() => {
        if (!natural || boxSize === 0) return 1;
        return Math.max(boxSize / natural.width, boxSize / natural.height);
    }, [natural, boxSize]);

    const clamp = React.useCallback(
        (next: Transform): Transform => {
            if (!natural || boxSize === 0) return next;

            const scale = clampNumber(
                next.scale,
                minScale,
                minScale * MAX_ZOOM,
            );
            const width = natural.width * scale;
            const height = natural.height * scale;

            return {
                scale,
                x: clampNumber(next.x, boxSize - width, 0),
                y: clampNumber(next.y, boxSize - height, 0),
            };
        },
        [natural, boxSize, minScale],
    );

    const reset = React.useCallback(() => {
        if (!natural || boxSize === 0) return;
        setTransform({
            scale: minScale,
            x: (boxSize - natural.width * minScale) / 2,
            y: (boxSize - natural.height * minScale) / 2,
        });
    }, [natural, boxSize, minScale]);

    React.useEffect(() => {
        reset();
    }, [reset]);

    const zoomAround = React.useCallback(
        (nextScale: number, focusX: number, focusY: number) => {
            setTransform((current) => {
                const scale = Math.min(
                    Math.max(nextScale, minScale),
                    minScale * MAX_ZOOM,
                );
                const ratio = scale / current.scale;
                return clamp({
                    scale,
                    x: focusX - (focusX - current.x) * ratio,
                    y: focusY - (focusY - current.y) * ratio,
                });
            });
        },
        [clamp, minScale],
    );

    const zoomToCentre = React.useCallback(
        (nextScale: number) => {
            zoomAround(nextScale, boxSize / 2, boxSize / 2);
        },
        [zoomAround, boxSize],
    );

    function pointerDistance() {
        const [a, b] = [...pointersRef.current.values()];
        if (!a || !b) return 0;
        return Math.hypot(a.x - b.x, a.y - b.y);
    }

    function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
        if (!isReady) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        pointersRef.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
        });
        if (pointersRef.current.size === 2) {
            pinchRef.current = {
                distance: pointerDistance(),
                scale: transform.scale,
            };
        }
    }

    function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
        const pointers = pointersRef.current;
        const previous = pointers.get(event.pointerId);
        if (!previous || !isReady) return;

        pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });

        if (pointers.size === 2 && pinchRef.current) {
            const distance = pointerDistance();
            if (distance === 0) return;

            const box = boxRef.current?.getBoundingClientRect();
            const [a, b] = [...pointers.values()];
            if (!box || !a || !b) return;

            const midX = (a.x + b.x) / 2 - box.left;
            const midY = (a.y + b.y) / 2 - box.top;
            const ratio = distance / pinchRef.current.distance;
            zoomAround(pinchRef.current.scale * ratio, midX, midY);
            return;
        }

        const dx = event.clientX - previous.x;
        const dy = event.clientY - previous.y;
        setTransform((current) =>
            clamp({ ...current, x: current.x + dx, y: current.y + dy }),
        );
    }

    function handlePointerUp(event: React.PointerEvent<HTMLDivElement>) {
        pointersRef.current.delete(event.pointerId);
        if (pointersRef.current.size < 2) pinchRef.current = null;
        if (event.currentTarget.hasPointerCapture(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId);
        }
    }

    React.useEffect(() => {
        const element = boxRef.current;
        if (!element || !isReady) return;

        function onWheel(event: WheelEvent) {
            event.preventDefault();
            const box = element!.getBoundingClientRect();
            setTransform((current) => {
                const factor = Math.exp(-event.deltaY / 400);
                const scale = Math.min(
                    Math.max(current.scale * factor, minScale),
                    minScale * MAX_ZOOM,
                );
                const focusX = event.clientX - box.left;
                const focusY = event.clientY - box.top;
                const ratio = scale / current.scale;
                return clamp({
                    scale,
                    x: focusX - (focusX - current.x) * ratio,
                    y: focusY - (focusY - current.y) * ratio,
                });
            });
        }

        element.addEventListener("wheel", onWheel, { passive: false });
        return () => element.removeEventListener("wheel", onWheel);
    }, [isReady, clamp, minScale]);

    function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
        if (!isReady) return;

        const pan: Record<string, [number, number]> = {
            ArrowLeft: [-KEYBOARD_STEP, 0],
            ArrowRight: [KEYBOARD_STEP, 0],
            ArrowUp: [0, -KEYBOARD_STEP],
            ArrowDown: [0, KEYBOARD_STEP],
        };

        const step = pan[event.key];
        if (step) {
            event.preventDefault();
            setTransform((current) =>
                clamp({
                    ...current,
                    x: current.x + step[0],
                    y: current.y + step[1],
                }),
            );
            return;
        }

        if (event.key === "+" || event.key === "=") {
            event.preventDefault();
            zoomToCentre(transform.scale * 1.15);
        } else if (event.key === "-" || event.key === "_") {
            event.preventDefault();
            zoomToCentre(transform.scale / 1.15);
        }
    }

    React.useImperativeHandle(
        controlRef,
        () => ({
            async getCroppedFile() {
                const image = imageRef.current;
                if (!image || !natural || boxSize === 0 || failed) return null;

                const canvas = document.createElement("canvas");
                canvas.width = outputSize;
                canvas.height = outputSize;
                const context = canvas.getContext("2d");
                if (!context) return null;

                const sourceSize = boxSize / transform.scale;
                context.imageSmoothingQuality = "high";
                context.drawImage(
                    image,
                    -transform.x / transform.scale,
                    -transform.y / transform.scale,
                    sourceSize,
                    sourceSize,
                    0,
                    0,
                    outputSize,
                    outputSize,
                );

                const blob = await new Promise<Blob | null>((resolve) =>
                    canvas.toBlob(
                        (result) => resolve(result),
                        "image/webp",
                        0.92,
                    ),
                );
                if (!blob) return null;

                return new File([blob], "profilbilde.webp", {
                    type: "image/webp",
                });
            },
        }),
        [natural, boxSize, transform, outputSize, failed],
    );

    const zoom = transform.scale / minScale;

    return (
        <div className={cn("flex flex-col gap-4", className)}>
            <div
                ref={boxRef}
                role="application"
                aria-label={labels.cropRegion}
                aria-describedby="avatar-cropper-instructions"
                tabIndex={isReady ? 0 : -1}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                onKeyDown={handleKeyDown}
                className={cn(
                    "relative aspect-square w-full touch-none overflow-hidden rounded-lg bg-muted select-none",
                    "focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                    isReady ? "cursor-grab active:cursor-grabbing" : null,
                )}
            >
                {objectUrl ? (
                    <img
                        ref={imageRef}
                        src={objectUrl}
                        alt=""
                        draggable={false}
                        onLoad={(event) => {
                            const target = event.currentTarget;
                            setNatural({
                                width: target.naturalWidth,
                                height: target.naturalHeight,
                            });
                            setFailed(false);
                        }}
                        onError={() => setFailed(true)}
                        style={
                            natural
                                ? {
                                      width: natural.width * transform.scale,
                                      height: natural.height * transform.scale,
                                      transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`,
                                  }
                                : undefined
                        }
                        className={cn(
                            "absolute top-0 left-0 max-w-none origin-top-left",
                            natural ? "visible" : "invisible",
                        )}
                    />
                ) : null}

                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_9999px_rgba(0,0,0,0.55)] ring-2 ring-white/70 ring-inset"
                />

                {!isReady && !failed ? (
                    <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white">
                        <Spinner />
                        {labels.loading}
                    </div>
                ) : null}

                {failed ? (
                    <div className="absolute inset-0 flex items-center justify-center px-6 text-center text-sm text-white">
                        {labels.failed}
                    </div>
                ) : null}
            </div>

            <div className="flex items-center gap-3">
                <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    aria-label={labels.zoomOut}
                    disabled={!isReady}
                    onClick={() => zoomToCentre(transform.scale / 1.2)}
                >
                    <Minus />
                </Button>
                <Slider
                    aria-label={labels.zoomLabel}
                    disabled={!isReady}
                    min={1}
                    max={MAX_ZOOM}
                    step={0.01}
                    value={zoom}
                    onValueChange={(next) => {
                        const value = Array.isArray(next) ? next[0] : next;
                        if (value !== undefined) zoomToCentre(minScale * value);
                    }}
                    className="flex-1"
                />
                <Button
                    type="button"
                    size="icon-sm"
                    variant="outline"
                    aria-label={labels.zoomIn}
                    disabled={!isReady}
                    onClick={() => zoomToCentre(transform.scale * 1.2)}
                >
                    <Plus />
                </Button>
                <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled={!isReady}
                    onClick={reset}
                >
                    <RotateCcw />
                    {labels.reset}
                </Button>
            </div>

            <p
                id="avatar-cropper-instructions"
                className="text-xs text-muted-foreground"
            >
                {labels.instructions}
            </p>
        </div>
    );
}
