import { schema } from "@leonardo/db";
import type { RegistrationStatus } from "@leonardo/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";
import { createDeferredNotifications } from "../notification/deferred";
import { DEFAULT_STATUSES as SEAT_HOLDING_STATUSES } from "./access";
import { createPaymentObligations } from "./payment";
import {
    calculateWaitlistPositions,
    findSwapTarget,
    loadPrioritization,
} from "./priority";
import {
    canRegisterBasedOnStrikes,
    eventEnforcesStrikes,
    getStrikeCountsForUsers,
} from "./strikes";

export async function resolveRegistrationsForEvent(
    eventId: string,
    ctx: AppContext,
): Promise<void> {
    const notifications = createDeferredNotifications();

    await ctx.db.transaction(async (tx) => {
        const txCtx = { ...ctx, db: tx };
        await tx
            .select({ id: schema.event.id })
            .from(schema.event)
            .where(eq(schema.event.id, eventId))
            .for("update");

        const pendingRegistrations = await tx
            .select()
            .from(schema.eventRegistration)
            .where(
                and(
                    eq(schema.eventRegistration.eventId, eventId),
                    eq(schema.eventRegistration.status, "pending"),
                ),
            )
            .orderBy(schema.eventRegistration.createdAt)
            .for("update");

        if (pendingRegistrations.length === 0) {
            return;
        }

        const event = await tx.query.event.findFirst({
            where: { id: eventId },
            with: {
                registrations: {
                    where: { status: { ne: "pending" } },
                },
                pools: true,
                priorityUsers: true,
            },
        });

        if (!event) {
            throw new Error(`Event not found: ${eventId}`);
        }

        if (!event.requiresSigningUp || event.isRegistrationClosed) {
            for (const registration of pendingRegistrations) {
                await tx
                    .update(schema.eventRegistration)
                    .set({ status: "cancelled" })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, eventId),
                            eq(
                                schema.eventRegistration.userId,
                                registration.userId,
                            ),
                        ),
                    );
            }
            return;
        }

        const registeredCount = event.registrations.filter((r) =>
            (SEAT_HOLDING_STATUSES as readonly string[]).includes(r.status),
        ).length;

        const isUnlimitedCapacity = event.capacity === null;
        let availableSpots = isUnlimitedCapacity
            ? Number.POSITIVE_INFINITY
            : Math.max(0, (event.capacity ?? 0) - registeredCount);

        const enforcesStrikes = eventEnforcesStrikes(event);

        const batchUserIds = pendingRegistrations.map(
            (registration) => registration.userId,
        );

        const isUserPrioritizedForEvent = await loadPrioritization(
            [...batchUserIds, ...event.registrations.map((r) => r.userId)],
            event,
            enforcesStrikes,
            tx,
        );

        const strikeCounts = await getStrikeCountsForUsers(batchUserIds, tx);

        const registeredUserIds = new Set<string>();

        const promotedUserIds = new Set<string>();

        for (const registration of pendingRegistrations) {
            const { userId, createdAt } = registration;

            const strikeCount = strikeCounts.get(userId) ?? 0;

            const { allowed, reason } = canRegisterBasedOnStrikes(
                strikeCount,
                event.registrationStart,
                createdAt,
                !event.isPaidEvent,
            );

            if (!allowed) {
                await tx
                    .update(schema.eventRegistration)
                    .set({ status: "cancelled" })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, eventId),
                            eq(schema.eventRegistration.userId, userId),
                        ),
                    );

                notifications.add({
                    userId,
                    title: "Påmelding ikke godkjent",
                    description: `Din påmelding til ${event.title} ble ikke godkjent: ${reason}`,
                    link: `${env.WEBSITE_URL}/arrangementer/${event.slug}`,
                    emailTemplate: {
                        name: "RegistrationBlockedEmail",
                        props: {
                            eventName: event.title,
                            reason,
                            logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                        },
                    },
                });
                console.log(
                    `User ${userId} blocked from registration: ${reason}`,
                );
                continue;
            }

            const isPrioritized = isUserPrioritizedForEvent(userId);

            let finalStatus: RegistrationStatus;
            let swappedUserId: string | null = null;

            if (isUnlimitedCapacity || availableSpots > 0) {
                finalStatus = "registered";
                if (!isUnlimitedCapacity) {
                    availableSpots--;
                }
            } else if (isPrioritized) {
                const swapTarget = await findSwapTarget(
                    event.registrations,
                    event,
                    enforcesStrikes,
                    tx,
                );

                if (swapTarget) {
                    const rightfulHeir = event.registrations
                        .filter(
                            (r) =>
                                r.status === "waitlisted" &&
                                r.createdAt < registration.createdAt &&
                                isUserPrioritizedForEvent(r.userId),
                        )
                        .sort(
                            (a, b) =>
                                a.createdAt.getTime() - b.createdAt.getTime(),
                        )[0];

                    await tx
                        .update(schema.eventRegistration)
                        .set({
                            status: "waitlisted",
                            waitlistPosition: null,
                        })
                        .where(
                            and(
                                eq(schema.eventRegistration.eventId, eventId),
                                eq(
                                    schema.eventRegistration.userId,
                                    swapTarget.userId,
                                ),
                            ),
                        );

                    swappedUserId = swapTarget.userId;
                    finalStatus = rightfulHeir ? "waitlisted" : "registered";

                    if (rightfulHeir) {
                        await tx
                            .update(schema.eventRegistration)
                            .set({
                                status: "registered",
                                waitlistPosition: null,
                                promotedFromWaitlistAt: new Date(),
                            })
                            .where(
                                and(
                                    eq(
                                        schema.eventRegistration.eventId,
                                        eventId,
                                    ),
                                    eq(
                                        schema.eventRegistration.userId,
                                        rightfulHeir.userId,
                                    ),
                                ),
                            );
                        promotedUserIds.add(rightfulHeir.userId);
                        rightfulHeir.status = "registered";
                        rightfulHeir.waitlistPosition = null;

                        const heirUrl = `${env.WEBSITE_URL}/arrangementer/${event.slug}`;
                        notifications.add({
                            userId: rightfulHeir.userId,
                            title: `Du har fått plass på ${event.title}!`,
                            description: `En plass ble ledig, og du er nå påmeldt ${event.title}.`,
                            link: heirUrl,
                            emailTemplate: {
                                name: "RegistrationConfirmedEmail",
                                props: {
                                    eventName: event.title,
                                    eventUrl: heirUrl,
                                    logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                                },
                            },
                        });
                    }

                    registeredUserIds.delete(swapTarget.userId);

                    console.log(
                        `User ${swapTarget.userId} swapped to waitlist by prioritized user ${userId}`,
                    );
                } else {
                    finalStatus = "waitlisted";
                }
            } else {
                finalStatus = "waitlisted";
            }

            if (finalStatus === "registered") {
                registeredUserIds.add(userId);
            } else {
                await tx
                    .update(schema.eventRegistration)
                    .set({
                        status: finalStatus,
                        waitlistPosition: null,
                    })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, eventId),
                            eq(schema.eventRegistration.userId, userId),
                        ),
                    );
            }

            let waitlistPosition: number | null = null;
            if (finalStatus === "waitlisted") {
                const positions = await calculateWaitlistPositions(
                    eventId,
                    event,
                    enforcesStrikes,
                    tx,
                );
                waitlistPosition = positions.get(userId) ?? null;

                await tx
                    .update(schema.eventRegistration)
                    .set({ waitlistPosition })
                    .where(
                        and(
                            eq(schema.eventRegistration.eventId, eventId),
                            eq(schema.eventRegistration.userId, userId),
                        ),
                    );
            }

            const eventUrl = `${env.WEBSITE_URL}/arrangementer/${event.slug}`;

            if (finalStatus === "registered") {
                notifications.add({
                    userId,
                    title: `Du er påmeldt ${event.title}!`,
                    description: `Din påmelding til ${event.title} er bekreftet.`,
                    link: eventUrl,
                    emailTemplate: {
                        name: "RegistrationConfirmedEmail",
                        props: {
                            eventName: event.title,
                            eventUrl,
                            logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                        },
                    },
                });
            } else if (finalStatus === "waitlisted" && waitlistPosition) {
                notifications.add({
                    userId,
                    title: `Du er på venteliste for ${event.title}`,
                    description: `Du er nå på venteliste for ${event.title} (posisjon ${waitlistPosition}).`,
                    link: eventUrl,
                    emailTemplate: {
                        name: "WaitlistPlacementEmail",
                        props: {
                            eventName: event.title,
                            eventUrl,
                            position: waitlistPosition,
                            logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                        },
                    },
                });
            }

            console.log(
                `User ${userId} resolved to status: ${finalStatus}${waitlistPosition ? ` (position ${waitlistPosition})` : ""}`,
            );

            const shouldRecalculateWaitlist =
                swappedUserId ||
                (finalStatus === "waitlisted" && isPrioritized);

            if (shouldRecalculateWaitlist) {
                const positions = await calculateWaitlistPositions(
                    eventId,
                    event,
                    enforcesStrikes,
                    tx,
                );

                for (const [waitlistedUserId, newPosition] of positions) {
                    await tx
                        .update(schema.eventRegistration)
                        .set({ waitlistPosition: newPosition })
                        .where(
                            and(
                                eq(schema.eventRegistration.eventId, eventId),
                                eq(
                                    schema.eventRegistration.userId,
                                    waitlistedUserId,
                                ),
                            ),
                        );

                    if (waitlistedUserId === swappedUserId) {
                        const eventUrl = `${env.WEBSITE_URL}/arrangementer/${event.slug}`;
                        notifications.add({
                            userId: waitlistedUserId,
                            title: `Endring i din påmelding til ${event.title}`,
                            description: `Din påmelding til ${event.title} har blitt flyttet til venteliste (posisjon ${newPosition}).`,
                            link: eventUrl,
                            emailTemplate: {
                                name: "SwappedToWaitlistEmail",
                                props: {
                                    eventName: event.title,
                                    eventUrl,
                                    position: newPosition,
                                    logoUrl: `${env.WEBSITE_URL}/logo512.png`,
                                },
                            },
                        });
                    }
                }
            }

            if (finalStatus === "registered" || finalStatus === "waitlisted") {
                event.registrations.push({
                    eventId,
                    userId,
                    status: finalStatus,
                    waitlistPosition,
                    createdAt: registration.createdAt,
                    updatedAt: new Date(),
                    attendedAt: null,
                    evaluationReminderSentAt: null,
                    promotedFromWaitlistAt: null,
                    allowPhoto: registration.allowPhoto,
                });
            }
            if (swappedUserId) {
                const swappedIndex = event.registrations.findIndex(
                    (r) => r.userId === swappedUserId,
                );
                if (swappedIndex !== -1) {
                    const existing = event.registrations[swappedIndex];
                    if (existing) {
                        event.registrations[swappedIndex] = {
                            eventId: existing.eventId,
                            userId: existing.userId,
                            status: "waitlisted",
                            waitlistPosition: null,
                            createdAt: existing.createdAt,
                            updatedAt: new Date(),
                            attendedAt: existing.attendedAt,
                            evaluationReminderSentAt:
                                existing.evaluationReminderSentAt,
                            promotedFromWaitlistAt:
                                existing.promotedFromWaitlistAt,
                            allowPhoto: existing.allowPhoto,
                        };
                    }
                }
            }
        }

        if (registeredUserIds.size > 0) {
            await tx
                .update(schema.eventRegistration)
                .set({ status: "registered", waitlistPosition: null })
                .where(
                    and(
                        eq(schema.eventRegistration.eventId, eventId),
                        inArray(schema.eventRegistration.userId, [
                            ...registeredUserIds,
                        ]),
                    ),
                );
        }

        const spotHolders = [...registeredUserIds, ...promotedUserIds];
        if (spotHolders.length > 0) {
            await createPaymentObligations(txCtx, event, spotHolders);
        }
    });

    await notifications.flush(ctx);
}
