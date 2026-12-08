import { hasPermission } from "@leonardo/auth/rbac";
import { userHasRole } from "@leonardo/auth/roles";
import { schema } from "@leonardo/db";
import { eq, sql } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import {
    getUserInstituteIds,
    isUserInInstitute,
} from "../../../lib/event/institute";
import {
    getUserPriorityFacts,
    matchesPriorityRules,
} from "../../../lib/event/priority";
import { enqueueRegistrationResolve } from "../../../lib/event/resolve-queue";
import { getUnansweredEvaluations } from "../../../lib/form/evaluation";
import { route } from "../../../lib/route";
import { hasAcceptedEventRules } from "../../../lib/user/settings";
import { requireAuth } from "../../../middleware/auth";
import {
    createRegistrationBodySchema,
    eventRegistrationResponseSchema,
} from "../schema";

export const registerToEventRoute = route().post(
    "/:eventId/registration",
    describeRoute({
        tags: ["events"],
        summary: "Register to an event",
        operationId: "createEventRegistration",
        description:
            "Create a new registration for the authenticated user to attend an event, initially with pending status. Requires the 'events:registrations:create' permission — granted by the member baseline role (active students), not by the alumni role — unless the event has openToAlumni set, which lets alumni register for that event alone.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: eventRegistrationResponseSchema,
            description: "OK",
        })
        .notFound({ description: "Event not found" })
        .forbidden({
            description:
                "User may not register for events at all, has not accepted the event rules, owes an answer to an evaluation, or the event only allows members covered by a priority pool or members of a specific institute to register",
        })
        .response({
            statusCode: 409,
            description:
                "Event is not open for registration or user already registered",
        })
        .build(),
    requireAuth,
    validator("json", createRegistrationBodySchema),
    async (c) => {
        const now = new Date();
        const eventId = c.req.param("eventId");
        const userId = c.get("user").id;
        const ctx = c.get("ctx");
        const { db } = ctx;
        const body = c.req.valid("json");

        const [
            event,
            canRegisterForEvents,
            hasAcceptedRules,
            unanswered,
            existingRegistration,
            userSettings,
        ] = await Promise.all([
            db.query.event.findFirst({
                where: { id: eventId },
                with: {
                    pools: true,
                    priorityUsers: true,
                    restrictedToInstitute: true,
                },
            }),
            hasPermission(ctx, userId, "events:registrations:create"),
            hasAcceptedEventRules(userId, ctx),
            getUnansweredEvaluations(ctx, userId),
            db.query.eventRegistration.findFirst({
                where: { eventId, userId },
            }),
            body.allowPhoto === undefined
                ? db.query.userSettings.findFirst({
                      where: { userId },
                      columns: { allowsPhotosByDefault: true },
                  })
                : undefined,
        ]);

        if (!event) {
            throw new HTTPException(404, { message: "Event not found" });
        }

        if (!canRegisterForEvents) {
            const isAlumni =
                event.openToAlumni &&
                (await userHasRole(ctx, userId, "alumni"));

            if (!isAlumni) {
                throw new HTTPException(403, {
                    message:
                        "Forbidden - requires permission: events:registrations:create",
                });
            }
        }

        if (event.isRegistrationClosed || !event.requiresSigningUp) {
            throw new HTTPException(409, {
                message: "Event is not open for registration",
            });
        }

        if (event.registrationStart && now < event.registrationStart) {
            throw new HTTPException(409, {
                message: "Registration has not opened yet",
            });
        }

        if (event.registrationEnd && now > event.registrationEnd) {
            throw new HTTPException(409, {
                message: "Registration has closed",
            });
        }

        if (!hasAcceptedRules) {
            throw new HTTPException(403, {
                message:
                    "You must accept the event rules before registering for events",
            });
        }

        if (unanswered.length > 0) {
            const titles = unanswered.map((e) => e.eventTitle).join(", ");
            throw new HTTPException(403, {
                message: `Du må svare på evalueringen for ${titles} før du kan melde deg på flere arrangementer`,
            });
        }

        if (event.restrictedToInstituteId !== null) {
            const userInstituteIds = await getUserInstituteIds(userId, db);

            if (
                !isUserInInstitute(
                    event.restrictedToInstituteId,
                    userInstituteIds,
                )
            ) {
                const shortName =
                    event.restrictedToInstitute?.shortName ?? "instituttet";
                throw new HTTPException(403, {
                    message: `This event is only open to students at ${shortName}`,
                });
            }
        }

        if (event.onlyAllowPrioritized) {
            const priorityFacts = await getUserPriorityFacts(userId, db);

            const matchesRules = matchesPriorityRules({
                userGroupSlugs: priorityFacts.groupSlugs,
                userClassYear: priorityFacts.classYear,
                supersededStudySlugs: priorityFacts.supersededStudySlugs,
                event,
                isNamedIndividually: event.priorityUsers.some(
                    (entry) => entry.userId === userId,
                ),
            });

            if (!matchesRules) {
                throw new HTTPException(403, {
                    message:
                        "This event only allows members in a priority pool to register",
                });
            }
        }

        if (
            existingRegistration &&
            existingRegistration.status !== "cancelled"
        ) {
            throw new HTTPException(409, {
                message: "User is already registered for this event",
            });
        }

        const allowPhoto =
            body.allowPhoto ?? userSettings?.allowsPhotosByDefault ?? true;

        await db
            .insert(schema.eventRegistration)
            .values({
                eventId,
                userId,
                status: "pending",
                allowPhoto,
            })
            .onConflictDoUpdate({
                target: [
                    schema.eventRegistration.userId,
                    schema.eventRegistration.eventId,
                ],
                set: {
                    status: "pending",
                    allowPhoto,
                    waitlistPosition: null,
                    attendedAt: null,
                    promotedFromWaitlistAt: null,
                    createdAt: sql`now()`,
                    updatedAt: sql`now()`,
                },
                setWhere: eq(schema.eventRegistration.status, "cancelled"),
            });

        await enqueueRegistrationResolve(eventId, ctx);

        return c.json({
            eventId,
            userId,
            status: "pending" as const,
            createdAt: now.toISOString(),
            allowPhoto,
        });
    },
);
