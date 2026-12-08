import type Sharp from "sharp";
import type { LoggerType } from "~/middleware/logger";

let sharpModule: typeof Sharp | null | undefined;

const DECODERS_FOR_UPLOADS = [
    "VipsForeignLoadJpegBuffer",
    "VipsForeignLoadPngBuffer",
    "VipsForeignLoadWebpBuffer",
] as const;

async function loadSharp(logger?: LoggerType): Promise<typeof Sharp | null> {
    if (sharpModule !== undefined) {
        return sharpModule;
    }

    try {
        const loaded = (await import("sharp")).default;
        loaded.block({ operation: ["VipsForeignLoad"] });
        loaded.unblock({ operation: [...DECODERS_FOR_UPLOADS] });
        sharpModule = loaded;
    } catch (error) {
        sharpModule = null;
        logger?.error(
            { err: error },
            "sharp could not be loaded; uploads will be stored without optimization",
        );
    }

    return sharpModule;
}

export const IMAGE_MAX_DIMENSION = 2560;

export const IMAGE_WEBP_QUALITY = 80;

const OPTIMIZABLE_MIME_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
]);

export function isOptimizableImage(contentType: string | undefined): boolean {
    return contentType !== undefined && OPTIMIZABLE_MIME_TYPES.has(contentType);
}

export type OptimizedImage = {
    buffer: Buffer;
    contentType: string;
    filename: string;
    width: number;
    height: number;
};

export async function optimizeImage(
    buffer: Buffer,
    contentType: string | undefined,
    originalFilename: string,
    logger?: LoggerType,
): Promise<OptimizedImage | null> {
    if (!isOptimizableImage(contentType)) {
        return null;
    }

    const sharp = await loadSharp(logger);
    if (!sharp) {
        return null;
    }

    try {
        const optimized = await sharp(buffer, { failOn: "none" })
            .rotate()
            .resize({
                width: IMAGE_MAX_DIMENSION,
                height: IMAGE_MAX_DIMENSION,
                fit: "inside",
                withoutEnlargement: true,
            })
            .webp({ quality: IMAGE_WEBP_QUALITY })
            .toBuffer({ resolveWithObject: true });

        if (optimized.data.length >= buffer.length) {
            return null;
        }

        return {
            buffer: optimized.data,
            contentType: "image/webp",
            filename: replaceExtension(originalFilename, "webp"),
            width: optimized.info.width,
            height: optimized.info.height,
        };
    } catch (error) {
        logger?.warn(
            { err: error, originalFilename, contentType },
            "Image optimization failed, storing original",
        );
        return null;
    }
}

export const IMAGE_VARIANT_WIDTHS = [
    160, 320, 480, 640, 960, 1280, 1920,
] as const;

export type ImageVariantWidth = (typeof IMAGE_VARIANT_WIDTHS)[number];

export function isImageVariantWidth(width: number): width is ImageVariantWidth {
    return (IMAGE_VARIANT_WIDTHS as readonly number[]).includes(width);
}

export const IMAGE_VARIANT_WEBP_QUALITY = 72;

export function imageVariantKey(key: string, width: ImageVariantWidth): string {
    return `derivatives/w${width}/${key}.webp`;
}

export async function resizeImage(
    buffer: Buffer,
    width: ImageVariantWidth,
    logger?: LoggerType,
): Promise<Buffer | null> {
    const sharp = await loadSharp(logger);
    if (!sharp) {
        return null;
    }

    try {
        return await sharp(buffer, { failOn: "none" })
            .rotate()
            .resize({ width, withoutEnlargement: true })
            .webp({ quality: IMAGE_VARIANT_WEBP_QUALITY })
            .toBuffer();
    } catch (error) {
        logger?.warn({ err: error, width }, "Image resize failed");
        return null;
    }
}

export function replaceExtension(filename: string, extension: string): string {
    const dot = filename.lastIndexOf(".");
    const base = dot > 0 ? filename.slice(0, dot) : filename;
    return `${base}.${extension}`;
}
