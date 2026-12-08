import { env } from "@leonardo/core/env";
import { HTTPAppException } from "~/lib/errors";
import type { StorageService } from "~/lib/storage";

export async function publishAsset(
    bucket: StorageService,
    key: string,
): Promise<string> {
    const asset = await bucket.getAsset(key);

    if (!asset) {
        throw HTTPAppException.BadRequest(
            `No uploaded file with key '${key}'. Upload it via POST /api/assets first.`,
        );
    }

    await bucket.promoteAsset(key);

    return `${env.ROOT_URL}/api/assets/${key}`;
}
