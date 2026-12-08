import { schema } from "@leonardo/db";
import { and, eq, inArray } from "drizzle-orm";
import type z from "zod";
import { hasPermission, hasScopedPermission } from "@leonardo/auth/rbac";
import { isMemberAudience } from "~/lib/auth";
import { DEFAULT_PAYMENT_GRACE_MINUTES } from "~/lib/event/payment";
import { describeRoute } from "~/lib/openapi";
import { userImageExtra } from "~/lib/user/avatar";
import { route } from "../../lib/route";
import { captureAuth } from "../../middleware/auth";
import { eventDetailSchema } from "./schema";

export const getRoute = route().get(
    "/:eventId",
    describeRoute({
        tags: ["events"],
        summary: "Get event by ID",
        operationId: "getEvent",
        description:
            "Retrieve detailed information about a specific event, including registration status for the authenticated user if available",
    })
        .schemaResponse({
            statusCode: 200,
            schema: eventDetailSchema,
            description: "The event was found",
        })
        .build(),
    captureAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const identifier = c.req.param("eventId");
        const isUuid =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
                identifier,
            );
        const event = await db.query.event.findFirst({
            where: isUuid ? { id: identifier } : { slug: identifier },
            with: {
                category: true,
                organizer: true,
                contactPerson: {
                    columns: { id: true, name: true, email: true },
                },
                reactions: {
                    columns: { userId: true, emoji: true },
                    with: {
                        user: {
                            columns: { name: true },
                            extras: userImageExtra,
                        },
                    },
                },
                restrictedToInstitute: {
                    columns: { slug: true, shortName: true, name: true },
                },
                priorityUsers: {
                    columns: {},
                    with: {
                        user: {
                            columns: {
                                id: true,
                                name: true,
                                username: true,
                            },
                            extras: userImageExtra,
                        },
                    },
                },
                pools: {
                    columns: { id: true, classYear: true },
                    with: {
                        group: {
                            columns: {
                                name: true,
                                slug: true,
                                logoUrl: true,
                                archivedAt: true,
                            },
                        },
                    },
                },
            },
        });

        if (!event) {
            return c.json("The event was not found", 404);
        }

        const user = c.get("user");

        if (event.visibility === "members" && !isMemberAudience(user)) {
            return c.json("The event was not found", 404);
        }

        const [registeredCount, waitlistCount] = await Promise.all([
            db.$count(
                schema.eventRegistration,
                and(
                    eq(schema.eventRegistration.eventId, event.id),
                    inArray(schema.eventRegistration.status, [
                        "registered",
                        "attended",
                        "no_show",
                    ]),
                ),
            ),
            db.$count(
                schema.eventRegistration,
                and(
                    eq(schema.eventRegistration.eventId, event.id),
                    eq(schema.eventRegistration.status, "waitlisted"),
                ),
            ),
        ]);

        let registration: z.infer<typeof eventDetailSchema>["registration"] =
            null;

        if (user) {
            const dbRegistration = await db.query.eventRegistration.findFirst({
                where: { userId: user.id, eventId: event.id },
            });

            if (dbRegistration) {
                const payments = event.isPaidEvent
                    ? await db.query.eventPayment.findMany({
                          columns: {
                              status: true,
                              expiresAt: true,
                          },
                          where: { eventId: event.id, userId: user.id },
                      })
                    : [];

                const hasPaid = payments.some(
                    (payment) => payment.status === "paid",
                );
                const pendingPayment = payments.find(
                    (payment) => payment.status === "pending",
                );

                registration = {
                    attendedAt:
                        dbRegistration.attendedAt?.toISOString() ?? null,
                    createdAt: dbRegistration.createdAt.toISOString(),
                    status: dbRegistration.status,
                    updatedAt: dbRegistration.updatedAt.toISOString(),
                    waitlistPosition: dbRegistration.waitlistPosition,
                    hasPaid,
                    paymentExpiresAt:
                        !hasPaid && pendingPayment?.expiresAt
                            ? pendingPayment.expiresAt.toISOString()
                            : null,
                };
            }
        }

        const organizer = event.organizer
            ? {
                  name: event.organizer.name,
                  slug: event.organizer.slug,
                  type: event.organizer.type,
                  image: event.organizer.logoUrl,
              }
            : null;

        const contactPerson = event.contactPerson
            ? {
                  id: event.contactPerson.id,
                  name: event.contactPerson.name,
                  email: isMemberAudience(user)
                      ? event.contactPerson.email
                      : null,
              }
            : null;

        const category = {
            slug: event.category.slug,
            label: event.category.label,
        };

        const reactions = event.reactions.map((r) => ({
            emoji: r.emoji,
            user: {
                id: r.userId,
                name: r.user.name,
                image: r.user.image,
            },
        }));

        const payInfo = event.isPaidEvent
            ? {
                  paymentGracePeriodMinutes: DEFAULT_PAYMENT_GRACE_MINUTES,
                  price: event.priceMinor || 0,
              }
            : null;

        const maySeePriorityUsers =
            event.priorityUsers.length > 0 &&
            user != null &&
            (event.createdByUserId === user.id ||
                (event.organizerGroupSlug
                    ? await hasScopedPermission(
                          ctx,
                          user.id,
                          ["events:update", "events:manage"],
                          `group:${event.organizerGroupSlug}`,
                      )
                    : await hasPermission(ctx, user.id, [
                          "events:update",
                          "events:manage",
                      ])));

        const priorityUsers = maySeePriorityUsers
            ? event.priorityUsers.map((entry) => ({
                  id: entry.user.id,
                  name: entry.user.name,
                  username: entry.user.username,
                  image: entry.user.image,
              }))
            : [];

        const priorityPools = event.pools
            .filter((pool) => !pool.group?.archivedAt)
            .map((pool) => ({
                classYear: pool.classYear,
                group: pool.group
                    ? {
                          name: pool.group.name,
                          slug: pool.group.slug,
                          logoUrl: pool.group.logoUrl,
                      }
                    : null,
            }));

        const returnEvent: z.infer<typeof eventDetailSchema> = {
            id: event.id,
            slug: event.slug,
            title: event.title,
            description: event.description ?? "",
            location: event.location,
            locationLat: event.locationLat,
            locationLng: event.locationLng,
            startTime: event.start.toISOString(),
            endTime: event.end.toISOString(),
            registrationStart: event.registrationStart?.toISOString() ?? null,
            registrationEnd: event.registrationEnd?.toISOString() ?? null,
            cancellationDeadline:
                event.cancellationDeadline?.toISOString() ?? null,
            organizer,
            contactPerson,
            contactInfo: isMemberAudience(user) ? event.contactInfo : null,
            category,
            closed: event.isRegistrationClosed,
            requiresSigningUp: event.requiresSigningUp,
            allowWaitlist: event.allowWaitlist,
            capacity: event.capacity,
            canCauseStrikes: event.canCauseStrikes,
            registeredCount,
            waitlistCount,
            image: event.imageUrl,
            imageAlt: event.imageAlt,
            createdById: event.createdByUserId,
            createdAt: event.createdAt.toISOString(),
            updatedAt: event.updatedAt.toISOString(),
            reactions,
            reactionsAllowed: event.reactionsAllowed,
            isPaidEvent: event.isPaidEvent,
            payInfo,
            enforcesPreviousStrikes: event.enforcesPreviousStrikes,
            onlyAllowPrioritized: event.onlyAllowPrioritized,
            openToAlumni: event.openToAlumni,
            restrictedToInstitute: event.restrictedToInstitute ?? null,
            visibility: event.visibility,
            priorityPools,
            priorityUsers,
            registration,
        };

        return c.json(returnEvent);
    },
);
