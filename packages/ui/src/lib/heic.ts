const HEIC_EXTENSIONS = [".heic", ".heif"];

const HEIC_MIME_TYPES = ["image/heic", "image/heif", "image/heic-sequence"];

export function isHeicFile(file: File): boolean {
    const name = file.name.toLowerCase();
    return (
        HEIC_MIME_TYPES.includes(file.type.toLowerCase()) ||
        HEIC_EXTENSIONS.some((extension) => name.endsWith(extension))
    );
}

function toJpegName(name: string): string {
    return name.replace(/\.(heic|heif)$/i, ".jpg");
}

export async function convertHeicToJpeg(file: File): Promise<File> {
    if (!isHeicFile(file)) return file;

    const { heicTo } = await import("heic-to");

    const blob = HEIC_MIME_TYPES.includes(file.type.toLowerCase())
        ? file
        : new Blob([file], { type: "image/heic" });

    try {
        const converted = await heicTo({
            blob,
            type: "image/jpeg",
            quality: 0.9,
        });

        return new File([converted], toJpegName(file.name), {
            type: "image/jpeg",
            lastModified: file.lastModified,
        });
    } catch (error) {
        throw new Error(
            `Fikk ikke konvertert «${file.name}». Lagre bildet som JPEG på telefonen og prøv igjen.`,
            { cause: error },
        );
    }
}

export async function convertHeicFiles(files: File[]): Promise<File[]> {
    return Promise.all(files.map(convertHeicToJpeg));
}
