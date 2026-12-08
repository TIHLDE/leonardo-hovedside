import { convertHeicToJpeg } from "#/lib/heic";

export const CLIENT_MAX_DIMENSION = 2560;

export const CLIENT_MAX_SIZE_MB = 4;

const COMPRESSION_OPTIONS = {
    maxSizeMB: CLIENT_MAX_SIZE_MB,
    maxWidthOrHeight: CLIENT_MAX_DIMENSION,
    useWebWorker: true,
    initialQuality: 0.85,
};

function isCompressibleImage(file: File): boolean {
    return file.type.startsWith("image/") && file.type !== "image/gif";
}

function inferMimeFromFilename(name: string): string | null {
    const ext = name.toLowerCase().split(".").pop();
    switch (ext) {
        case "jpg":
        case "jpeg":
            return "image/jpeg";
        case "png":
            return "image/png";
        case "webp":
            return "image/webp";
        case "gif":
            return "image/gif";
        case "pdf":
            return "application/pdf";
        default:
            return null;
    }
}

const EXTENSION_BY_MIME: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
    "application/pdf": "pdf",
};

function toFile(data: Blob, originalName: string, type: string): File {
    const extension = EXTENSION_BY_MIME[type];
    const currentExtension = originalName.toLowerCase().split(".").pop();
    const name =
        extension && currentExtension !== extension
            ? `${originalName.replace(/\.[^.]+$/, "")}.${extension}`
            : originalName;

    return new File([data], name, { type });
}

export async function compressImageFile(file: File): Promise<File> {
    const readable = await convertHeicToJpeg(file);

    if (!isCompressibleImage(readable)) return readable;

    try {
        const { default: imageCompression } =
            await import("browser-image-compression");
        const compressed = await imageCompression(
            readable,
            COMPRESSION_OPTIONS,
        );

        if (compressed.size >= readable.size) return readable;

        const type =
            compressed.type ||
            readable.type ||
            inferMimeFromFilename(readable.name) ||
            "application/octet-stream";
        return toFile(compressed, readable.name, type);
    } catch {
        return readable;
    }
}

export async function compressImageFiles(files: File[]): Promise<File[]> {
    return Promise.all(files.map(compressImageFile));
}
