import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { optimizeImage } from "~/lib/asset/image";

describe("image decoders", () => {
    it("still optimizes a real PNG", async () => {
        const png = await sharp({
            create: {
                width: 400,
                height: 400,
                channels: 3,
                background: "#ff0000",
            },
        })
            .png({ compressionLevel: 0 })
            .toBuffer();

        const result = await optimizeImage(png, "image/png", "bilde.png");
        expect(result?.contentType).toBe("image/webp");
    });

    it("does not decode SVG bytes sent as a PNG", async () => {
        const svg = Buffer.from(
            '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="400" height="400"/></svg>',
        );

        expect(await optimizeImage(svg, "image/png", "bilde.png")).toBeNull();
        await expect(sharp(svg).png().toBuffer()).rejects.toThrow();
    });
});
