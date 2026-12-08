import { type DbSchema, schema } from "@leonardo/db";
import { type InferInsertModel, and, eq } from "drizzle-orm";
import { validatePriorityPools } from "~/lib/event/validate-priority-pools";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { promoteAssetUrls } from "~/lib/asset";
import { releaseReplacedAssetUrls } from "~/lib/asset/release";
import { promoteFromWaitlist } from "~/lib/event/payment";
import { describeRoute } from "~/lib/openapi";
import { canActOnEventsForGroup, requireEventAccess } from "~/lib/event/access";
import {
    calculateWaitlistPositions,
    resolvePriorityUserIds,
} from "~/lib/event/priority";
import { eventEnforcesStrikes } from "~/lib/event/strikes";
import { isEventOwner } from "../../lib/event/middleware";
import { generateUniqueEventSlug } from "../../lib/event/slug";
import { route } from "../../lib/route";
import { requireAuth } from "../../middleware/auth";
import { updateEventResponseSchema, updateEventSchema } from "./schema";

export const updateRoute = route().put(
    "/:id",
    describeRoute({
        tags: ["events"],
        summary: "Update event",
        operationId: "updateEvent",
        description:
            "Update an event by its ID. Event creators can update their own events. Users with 'events:update' or 'events:manage' — globally or for the arranging group — can update the events they hold it for.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: updateEventResponseSchema,
            description: "Updated",
        })
        .forbidden({
            description:
                "You must be the event creator or have events:update/events:manage permission",
        })
        .notFound({ description: "Not found" })
        .build(),
    requireAuth,
    requireEventAccess({
        permission: ["events:update", "events:manage"],
        param: "id",
        ownership: isEventOwner,
    }),
    validator("json", updateEventSchema),
    async (c) => {
        const body = c.req.valid("json");
        const eventId = c.req.param("id");
        const userId = c.get("user").id;
        const { db, bucket } = c.get("ctx");

        let capacityGrew = false;

        let previousImageUrl: string | null = null;

        const updatedSlug = await db.transaction(async (tx) => {
            const existing = await tx
                .select()
                .from(schema.event)
                .where(eq(schema.event.id, eventId))
                .limit(1);

            if (existing.length === 0 || !existing[0]) {
                throw new HTTPException(404, { message: "Event not found" });
            }
            const event = existing[0];

            previousImageUrl = event.imageUrl;

            const willBePaid = body.isPaidEvent ?? event.isPaidEvent;

            if (willBePaid) {
                if (body.canCauseStrikes) {
                    throw new HTTPException(400, {
                        message:
                            "canCauseStrikes cannot be true if isPaidEvent is true",
                    });
                }
                if (body.enforcesPreviousStrikes) {
                    throw new HTTPException(400, {
                        message:
                            "enforcesPreviousStrikes cannot be true if isPaidEvent is true",
                    });
                }
                if (body.cancellationDeadline) {
                    throw new HTTPException(400, {
                        message:
                            "cancellationDeadline cannot be set if isPaidEvent is true",
                    });
                }
            }

            if (body.categorySlug && body.categorySlug !== event.categorySlug) {
                const category = await tx
                    .select()
                    .from(schema.eventCategory)
                    .where(eq(schema.eventCategory.slug, body.categorySlug))
                    .limit(1);
                if (category.length === 0) {
                    throw new HTTPException(400, {
                        message: `Category with slug "${body.categorySlug}" does not exist`,
                    });
                }
            }
            if (
                body.organizerGroupSlug &&
                body.organizerGroupSlug !== event.organizerGroupSlug
            ) {
                const group = await tx
                    .select()
                    .from(schema.group)
                    .where(eq(schema.group.slug, body.organizerGroupSlug))
                    .limit(1);
                if (group.length === 0) {
                    throw new HTTPException(400, {
                        message: `Group with slug "${body.organizerGroupSlug}" does not exist`,
                    });
                }
                if (group[0]?.archivedAt) {
                    throw new HTTPException(400, {
                        message: `Gruppen "${body.organizerGroupSlug}" er arkivert og kan ikke arrangere`,
                    });
                }

                if (
                    !(await canActOnEventsForGroup(
                        { ...c.get("ctx"), db: tx },
                        userId,
                        body.organizerGroupSlug,
                        ["events:update", "events:manage"],
                    ))
                ) {
                    throw new HTTPException(403, {
                        message: `Forbidden - requires events:update or events:manage for group "${body.organizerGroupSlug}"`,
                    });
                }
            }
            await validatePriorityPools(
                tx,
                body.priorityPools,
                body.organizerGroupSlug ?? event.organizerGroupSlug,
            );

            if (
                body.contactPersonUserId &&
                body.contactPersonUserId !== event.contactPersonId
            ) {
                const contactPerson = await tx
                    .select()
                    .from(schema.user)
                    .where(eq(schema.user.id, body.contactPersonUserId))
                    .limit(1);
                if (contactPerson.length === 0) {
                    throw new HTTPException(400, {
                        message: `User with ID "${body.contactPersonUserId}" does not exist`,
                    });
                }
            }

            let restrictedToInstituteId: number | null | undefined;
            if (body.restrictedToInstituteSlug === null) {
                restrictedToInstituteId = null;
            } else if (body.restrictedToInstituteSlug) {
                const institute = await tx
                    .select({ id: schema.institute.id })
                    .from(schema.institute)
                    .where(
                        eq(
                            schema.institute.slug,
                            body.restrictedToInstituteSlug,
                        ),
                    )
                    .limit(1);
                if (!institute[0]) {
                    throw new HTTPException(400, {
                        message: `Institute with slug "${body.restrictedToInstituteSlug}" does not exist`,
                    });
                }
                restrictedToInstituteId = institute[0].id;
            }

            let slug = event.slug;
            if (body.title && body.title !== event.title) {
                slug = await generateUniqueEventSlug(
                    body.title,
                    body.start ? new Date(body.start) : event.start,
                    tx,
                );
                if (slug.length > 256) {
                    throw new HTTPException(400, {
                        message:
                            "Generated slug is too long (> 256 chars). Please use a shorter title",
                    });
                }
            }

            if (body.priorityPools) {
                await tx
                    .delete(schema.eventPriorityPool)
                    .where(eq(schema.eventPriorityPool.eventId, eventId));

                if (body.priorityPools.length) {
                    await tx.insert(schema.eventPriorityPool).values(
                        body.priorityPools.map((pool) => ({
                            eventId,
                            groupSlug: pool.groupSlug,
                            classYear: pool.classYear,
                        })),
                    );
                }
            }

            if (body.priorityUserIds) {
                await tx
                    .delete(schema.eventPriorityUser)
                    .where(eq(schema.eventPriorityUser.eventId, eventId));

                const priorityUserIds = await resolvePriorityUserIds(
                    body.priorityUserIds,
                    tx,
                );
                if (priorityUserIds.length > 0) {
                    await tx.insert(schema.eventPriorityUser).values(
                        priorityUserIds.map((priorityUserId) => ({
                            eventId,
                            userId: priorityUserId,
                        })),
                    );
                }
            }

            const updateDateNullable = (
                date: string | null | undefined,
            ): Date | null | undefined => {
                if (date === null) return null;
                if (date) return new Date(date);
                return undefined;
            };

            const updateDate = (date: string | undefined): Date | undefined => {
                if (date) return new Date(date);
                return undefined;
            };

            const nextPriceMinor = ((): number | null | undefined => {
                if (body.isPaidEvent === false) return null;
                if (body.price === undefined) return undefined;
                return body.price ? Math.round(body.price * 100) : null;
            })();

            const nextRegistrationStart = updateDateNullable(
                body.registrationStart,
            );

            const registrationStartChanged =
                nextRegistrationStart !== undefined &&
                (nextRegistrationStart?.getTime() ?? null) !==
                    (event.registrationStart?.getTime() ?? null);

            const updatedEvent: Partial<InferInsertModel<DbSchema["event"]>> = {
                allowWaitlist: body.allowWaitlist,
                categorySlug: body.categorySlug,
                contactPersonId: body.contactPersonUserId,
                contactInfo:
                    body.contactInfo === undefined
                        ? undefined
                        : body.contactInfo?.trim() || null,
                description: body.description,
                location: body.location,
                locationLat: body.locationLat,
                locationLng: body.locationLng,
                organizerGroupSlug: body.organizerGroupSlug,
                slug: slug,
                capacity: body.capacity,
                imageUrl: body.imageUrl,
                imageAlt: body.imageAlt,
                onlyAllowPrioritized: body.onlyAllowPrioritized,
                openToAlumni: body.openToAlumni,
                restrictedToInstituteId,
                visibility: body.visibility,
                isPaidEvent: body.isPaidEvent,
                isRegistrationClosed: body.isRegistrationClosed,
                reactionsAllowed: body.reactionsAllowed,
                requiresSigningUp: body.requiresSigningUp,
                enforcesPreviousStrikes: willBePaid
                    ? false
                    : body.enforcesPreviousStrikes,
                canCauseStrikes: willBePaid ? false : body.canCauseStrikes,
                priceMinor: nextPriceMinor,
                updatedAt: new Date(),
                title: body.title,
                start: updateDate(body.start),
                end: updateDate(body.end),
                registrationStart: nextRegistrationStart,
                registrationReminderSentAt: registrationStartChanged
                    ? null
                    : undefined,
                registrationEnd: updateDateNullable(body.registrationEnd),
                cancellationDeadline: willBePaid
                    ? null
                    : updateDateNullable(body.cancellationDeadline),
                updateByUserId: userId,
            };

            await tx
                .update(schema.event)
                .set(updatedEvent)
                .where(eq(schema.event.id, eventId));

            const priorityChanged =
                body.priorityPools !== undefined ||
                body.priorityUserIds !== undefined ||
                body.enforcesPreviousStrikes !== undefined;

            if (priorityChanged) {
                const refreshed = await tx.query.event.findFirst({
                    where: { id: eventId },
                    columns: {
                        enforcesPreviousStrikes: true,
                        isPaidEvent: true,
                    },
                    with: {
                        pools: true,
                        priorityUsers: true,
                    },
                });

                if (refreshed) {
                    const positions = await calculateWaitlistPositions(
                        eventId,
                        refreshed,
                        eventEnforcesStrikes(refreshed),
                        tx,
                    );

                    for (const [waitlistedUserId, position] of positions) {
                        await tx
                            .update(schema.eventRegistration)
                            .set({ waitlistPosition: position })
                            .where(
                                and(
                                    eq(
                                        schema.eventRegistration.eventId,
                                        eventId,
                                    ),
                                    eq(
                                        schema.eventRegistration.userId,
                                        waitlistedUserId,
                                    ),
                                ),
                            );
                    }
                }
            }

            const nextCapacity =
                body.capacity === undefined ? event.capacity : body.capacity;

            const stillRequiresSigningUp =
                body.requiresSigningUp ?? event.requiresSigningUp;

            capacityGrew =
                stillRequiresSigningUp &&
                event.capacity !== null &&
                (nextCapacity === null || nextCapacity > event.capacity);

            return slug;
        });

        await promoteAssetUrls(bucket, [body.imageUrl]);

        await releaseReplacedAssetUrls(c.get("ctx"), [
            [previousImageUrl, body.imageUrl],
        ]);

        if (capacityGrew) {
            const event = await db.query.event.findFirst({
                where: { id: eventId },
                with: { pools: true, priorityUsers: true },
            });

            if (event) {
                while (await promoteFromWaitlist(c.get("ctx"), event)) {}
            }
        }

        return c.json({ eventId, slug: updatedSlug }, 200);
    },
);
