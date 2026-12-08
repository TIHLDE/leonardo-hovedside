import { schema } from "@leonardo/db";
import type { RegistrationStatus } from "@leonardo/db/schema";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import type z from "zod";
import { canActOnEvent, strikePermissions } from "~/lib/event/access";
import { wasPromotedAfterStart } from "~/lib/event/strikes";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import { createStrikeSchema, strikeSchema } from "./schema";

const STRIKABLE_STATUSES: ReadonlySet<RegistrationStatus> = new Set([
    "registered",
    "attended",
    "no_show",
    "cancelled",
]);

export const createStrikeRoute = route().post(
    "/strikes",
    describeRoute({
        tags: ["strikes"],
        summary: "Create strike",
        operationId: "createStrike",
        description:
            "Give a user a strike (prikk) connected to an event. Requires 'events:strikes:create', or the right to arrange the event ('events:update' / 'events:manage') — globally or for the group arranging it.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: strikeSchema,
            description: "Strike created successfully",
        })
        .forbidden({
            description:
                "Requires events:strikes:create, or the right to arrange the event",
        })
        .badRequest({
            description: "The user had no place on the event",
        })
        .notFound({ description: "User or event not found" })
        .response({
            statusCode: 409,
            description:
                "The user already has a strike for this event, or was promoted from the waitlist after the event started",
        })
        .build(),
    requireAuth,
    requireAccess({
        permission: strikePermissions("create"),
        anyGroupScope: true,
    }),
    validator("json", createStrikeSchema),
    async (c) => {
        const body = c.req.valid("json");
        const { db } = c.get("ctx");

        const targetUser = await db.query.user.findFirst({
            columns: { id: true, name: true },
            extras: userImageExtra,
            where: { id: body.userId },
        });

        if (!targetUser) {
            throw new HTTPException(404, {
                message: `User with ID "${body.userId}" not found`,
            });
        }

        const targetEvent = await db.query.event.findFirst({
            columns: { id: true, title: true, slug: true, start: true },
            where: { id: body.eventId },
        });

        if (!targetEvent) {
            throw new HTTPException(404, {
                message: `Event with ID "${body.eventId}" not found`,
            });
        }

        if (
            !(await canActOnEvent(
                c.get("ctx"),
                c.get("user").id,
                body.eventId,
                strikePermissions("create"),
            ))
        ) {
            throw new HTTPException(403, {
                message:
                    "Forbidden - requires events:strikes:create, or the right to arrange events for the group behind this event",
            });
        }

        const registration = await db.query.eventRegistration.findFirst({
            columns: { status: true, promotedFromWaitlistAt: true },
            where: { userId: body.userId, eventId: body.eventId },
        });

        if (!registration || !STRIKABLE_STATUSES.has(registration.status)) {
            throw new HTTPException(400, {
                message:
                    "Medlemmet har ikke hatt plass på dette arrangementet, og kan ikke få prikk for det.",
            });
        }

        const existingStrike = await db.query.eventStrike.findFirst({
            columns: { id: true },
            where: { userId: body.userId, eventId: body.eventId },
        });

        if (existingStrike) {
            throw new HTTPException(409, {
                message:
                    "Medlemmet har allerede fått prikk for dette arrangementet. Fjern den først om antallet skal endres.",
            });
        }

        if (
            wasPromotedAfterStart(
                registration.promotedFromWaitlistAt,
                targetEvent.start,
            )
        ) {
            throw new HTTPException(409, {
                message:
                    "Medlemmet rykket opp fra ventelisten etter at arrangementet startet, og kan ikke få prikk for det.",
            });
        }

        const [newStrike] = await db
            .insert(schema.eventStrike)
            .values({
                userId: body.userId,
                eventId: body.eventId,
                count: body.count,
                reason: body.reason,
            })
            .returning();

        if (!newStrike) {
            throw new HTTPException(500, {
                message: "Failed to create strike",
            });
        }

        return c.json(
            {
                id: newStrike.id,
                userId: newStrike.userId,
                eventId: newStrike.eventId,
                count: newStrike.count,
                reason: newStrike.reason,
                createdAt: newStrike.createdAt.toISOString(),
                user: targetUser,
                event: {
                    id: targetEvent.id,
                    title: targetEvent.title,
                    slug: targetEvent.slug,
                },
            } satisfies z.infer<typeof strikeSchema>,
            201,
        );
    },
);
