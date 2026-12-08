import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { DEFAULT_STATUSES as SEAT_HOLDING_STATUSES } from "~/lib/event/access";
import { promoteFromWaitlist } from "~/lib/event/payment";
import { cancelPayment, getPaymentDetails } from "~/lib/vipps";
import { issueStrike, wasPromotedAfterStart } from "~/lib/event/strikes";
import { describeRoute } from "~/lib/openapi";
import { route } from "../../../lib/route";
import { requireAuth } from "../../../middleware/auth";

export const deleteEventRegistrationRoute = route().delete(
    "/:eventId/registration",
    describeRoute({
        tags: ["events"],
        summary: "Unregister from event",
        operationId: "deleteEventRegistration",
        description:
            "Remove the authenticated user's registration from an event. If the event can cause strikes and the user unregisters from a confirmed spot after the cancellation deadline, they are given 1 strike. Registrations with a completed payment cannot be cancelled by the user, and a spot cannot be given up after the event has ended.",
    })
        .response({ statusCode: 200, description: "OK" })
        .badRequest({
            description:
                "The spot is paid for, or the event has ended and the user holds a spot on it",
        })
        .build(),
    requireAuth,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const userId = c.get("user").id;
        const eventId = c.req.param("eventId");

        const event = await db.query.event.findFirst({
            columns: {
                id: true,
                title: true,
                slug: true,
                capacity: true,
                canCauseStrikes: true,
                cancellationDeadline: true,
                start: true,
                end: true,
                isPaidEvent: true,
                priceMinor: true,
                enforcesPreviousStrikes: true,
            },
            with: {
                pools: true,
                priorityUsers: true,
            },
            where: { id: eventId },
        });

        if (event && event.end <= new Date()) {
            const registration = await db.query.eventRegistration.findFirst({
                columns: { status: true },
                where: { userId, eventId },
            });

            if (
                registration &&
                (SEAT_HOLDING_STATUSES as readonly string[]).includes(
                    registration.status,
                )
            ) {
                throw new HTTPException(400, {
                    message:
                        "Arrangementet er over, så du kan ikke lenger melde deg av.",
                });
            }
        }

        if (event?.isPaidEvent) {
            const paidPayment = await db.query.eventPayment.findFirst({
                columns: { id: true },
                where: { userId, eventId, status: "paid" },
            });

            if (paidPayment) {
                throw new HTTPException(400, {
                    message:
                        "Du kan ikke melde deg av et arrangement du har betalt for. Ta kontakt med arrangøren for refusjon.",
                });
            }

            const startedPayment = await db.query.eventPayment.findFirst({
                columns: { id: true, providerPaymentId: true },
                where: {
                    userId,
                    eventId,
                    status: "pending",
                    providerPaymentId: { isNotNull: true },
                },
            });

            if (startedPayment?.providerPaymentId) {
                const reference = startedPayment.providerPaymentId;
                let details: Awaited<ReturnType<typeof getPaymentDetails>>;

                try {
                    details = await getPaymentDetails(reference);
                } catch {
                    throw new HTTPException(409, {
                        message:
                            "Vi får ikke tak i betalingsstatusen din akkurat nå. Prøv igjen om litt.",
                    });
                }

                if (
                    details.state === "AUTHORIZED" ||
                    details.aggregate.capturedAmount.value > 0 ||
                    details.aggregate.authorizedAmount.value > 0
                ) {
                    throw new HTTPException(400, {
                        message:
                            "Betalingen din er under behandling. Vent til den er bekreftet, og ta kontakt med arrangøren for refusjon.",
                    });
                }

                if (details.state === "CREATED") {
                    try {
                        await cancelPayment(reference);
                    } catch {
                        throw new HTTPException(409, {
                            message:
                                "Vi fikk ikke avbrutt betalingen din. Prøv igjen om litt.",
                        });
                    }
                }

                await db
                    .update(schema.eventPayment)
                    .set({ status: "failed" })
                    .where(eq(schema.eventPayment.id, startedPayment.id));
            }
        }

        const [deleted] = await db
            .delete(schema.eventRegistration)
            .where(
                and(
                    eq(schema.eventRegistration.userId, userId),
                    eq(schema.eventRegistration.eventId, eventId),
                ),
            )
            .returning();

        if (!deleted) {
            throw new HTTPException(404, { message: "Registration not found" });
        }

        if (event?.isPaidEvent) {
            await db
                .update(schema.eventPayment)
                .set({ status: "failed" })
                .where(
                    and(
                        eq(schema.eventPayment.userId, userId),
                        eq(schema.eventPayment.eventId, eventId),
                        eq(schema.eventPayment.status, "pending"),
                    ),
                );
        }

        const isLateCancellation =
            event?.canCauseStrikes &&
            !event.isPaidEvent &&
            event.cancellationDeadline != null &&
            deleted.status === "registered" &&
            new Date() > event.cancellationDeadline &&
            !wasPromotedAfterStart(deleted.promotedFromWaitlistAt, event.start);

        if (isLateCancellation) {
            await issueStrike(db, {
                eventId,
                userId,
                count: 1,
                reason: "Avmelding etter avmeldingsfristen",
            });
        }

        if (event && deleted.status === "registered") {
            await promoteFromWaitlist(ctx, event);
        }

        return c.text("OK");
    },
);
