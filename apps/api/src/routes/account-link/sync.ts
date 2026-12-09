import {
    feideTokenReader,
    NoFeideAccountError,
    syncFeideForUser,
} from "@leonardo/auth/feide";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuthAllowPending } from "~/middleware/auth";
import { accountLinkSyncResponseSchema } from "./schema";

export const accountLinkSyncRoute = route().post(
    "/sync",
    describeRoute({
        tags: ["account-link"],
        summary: "Sync study data from Feide for the current user",
        operationId: "syncFeideAccount",
        description:
            "Reads the caller's study programmes, cohort and campus from Feide and applies them, including derived study groups and the member/alumni role. Run after linking a Feide account, which cannot sync on its own. Safe to repeat.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: accountLinkSyncResponseSchema,
            description: "Study data synced",
        })
        .response({
            statusCode: 409,
            description: "No Feide account is linked to this user",
        })
        .response({
            statusCode: 502,
            description: "Feide could not be reached",
        })
        .build(),
    requireAuthAllowPending,
    async (c) => {
        const user = c.get("user");
        const { db, auth } = c.get("ctx");
        const logger = c.get("logger");

        try {
            await syncFeideForUser(
                db,
                user.id,
                feideTokenReader(await auth.$context),
            );
        } catch (error) {
            if (error instanceof NoFeideAccountError) {
                throw new HTTPException(409, {
                    message: "Ingen Feide-konto er koblet til denne brukeren.",
                });
            }

            logger.error(
                { err: error, userId: user.id },
                "Feide sync failed after account link",
            );
            throw new HTTPException(502, {
                message:
                    "Fikk ikke hentet studieopplysningene fra Feide. De hentes neste gang du logger inn.",
            });
        }

        return c.json({ success: true }, 200);
    },
);
