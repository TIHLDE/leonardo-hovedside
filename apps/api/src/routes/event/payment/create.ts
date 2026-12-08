import { randomUUID } from "node:crypto";
import { type DbSchema, schema } from "@leonardo/db";
import type { InferInsertModel, InferSelectModel } from "drizzle-orm";
import { and, eq, isNull } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { env } from "~/lib/env";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import {
    buildPaymentDescription,
    cancelPayment,
    createPayment,
    getPaymentDetails,
} from "~/lib/vipps";
import { requireAuth } from "~/middleware/auth";
import {
    createPaymentBodySchema,
    createPaymentResponseSchema,
} from "../schema";

function isWebsiteUrl(url: string): boolean {
    const { origin } = new URL(url);
    if (env.WEBSITE_ORIGINS.includes(origin)) return true;
    return (
        env.NODE_ENV !== "production" &&
        /^http:\/\/localhost(:\d+)?$/.test(origin)
    );
}

export const createPaymentRoute = route().post(
    "/:eventId/payment",
    describeRoute({
        tags: ["events", "payments"],
        summary: "Create payment for event",
        operationId: "createEventPayment",
        description:
            "Initiates a Vipps payment for an event registration. User must have a registered status for the event.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: createPaymentResponseSchema,
            description: "Payment created successfully",
        })
        .badRequest({ description: "event not found or not a paid event" })
        .notFound({ description: "Event or registration not found" })
        .response({
            statusCode: 409,
            description: "Payment already exists for this user and event",
        })
        .build(),
    requireAuth,
    validator("json", createPaymentBodySchema),
    async (c) => {
        const eventId = c.req.param("eventId");
        const user = c.get("user");
        const userId = user.id;
        const body = c.req.valid("json");
        if (!isWebsiteUrl(body.returnUrl)) {
            throw new HTTPException(400, {
                message: "Betalingen må sende deg tilbake til nettsiden.",
            });
        }
        const { db } = c.get("ctx");

        const event = await db.query.event.findFirst({
            where: { id: eventId },
        });

        if (!event) {
            throw new HTTPException(404, { message: "Event not found" });
        }

        if (!event.isPaidEvent || !event.priceMinor) {
            throw new HTTPException(400, {
                message: "This event does not require payment",
            });
        }

        const registration = await db.query.eventRegistration.findFirst({
            where: { eventId, userId },
        });

        if (!registration) {
            throw new HTTPException(404, {
                message: "You must register for the event before paying",
            });
        }

        if (registration.status !== "registered") {
            throw new HTTPException(400, {
                message: `Cannot create payment. Registration status is: ${registration.status}`,
            });
        }

        const existingPayments = await db.query.eventPayment.findMany({
            where: { eventId, userId },
        });

        let obligation = existingPayments.find(
            (p) => p.status === "pending" && !p.providerPaymentId,
        );

        if (existingPayments.some((p) => p.status === "paid")) {
            throw new HTTPException(409, {
                message: "The user has already paid for the event",
            });
        }

        const startedPayment = existingPayments.find(
            (p) => p.status === "pending" && p.providerPaymentId,
        );

        if (startedPayment?.providerPaymentId) {
            const reference = startedPayment.providerPaymentId;
            let details: Awaited<ReturnType<typeof getPaymentDetails>>;

            try {
                details = await getPaymentDetails(reference);
            } catch {
                throw new HTTPException(409, {
                    message: "A pending payment already exists for this event",
                });
            }

            if (
                details.state === "AUTHORIZED" ||
                details.aggregate.capturedAmount.value > 0 ||
                details.aggregate.authorizedAmount.value > 0
            ) {
                throw new HTTPException(409, {
                    message: "A pending payment already exists for this event",
                });
            }

            if (details.state === "CREATED") {
                try {
                    await cancelPayment(reference);
                } catch {
                    throw new HTTPException(409, {
                        message:
                            "A pending payment already exists for this event",
                    });
                }
            }

            obligation = startedPayment;
        }

        const vippsReference = randomUUID();

        let checkoutUrl: string;
        let payment: InferSelectModel<DbSchema["eventPayment"]> | undefined;

        try {
            checkoutUrl = await createPayment({
                amount: event.priceMinor,
                currency: "NOK",
                reference: vippsReference,
                userFlow: body.userFlow,
                returnUrl: body.returnUrl,
                description: buildPaymentDescription(event.title, user.name),
            });

            if (obligation) {
                [payment] = await db
                    .update(schema.eventPayment)
                    .set({
                        provider: "vipps",
                        providerPaymentId: vippsReference,
                        amountMinor: event.priceMinor,
                        currency: "NOK",
                        status: "pending",
                    })
                    .where(
                        and(
                            eq(schema.eventPayment.id, obligation.id),
                            obligation.providerPaymentId
                                ? eq(
                                      schema.eventPayment.providerPaymentId,
                                      obligation.providerPaymentId,
                                  )
                                : and(
                                      isNull(
                                          schema.eventPayment.providerPaymentId,
                                      ),
                                      eq(schema.eventPayment.status, "pending"),
                                  ),
                        ),
                    )
                    .returning();
            } else {
                const newPayment: InferInsertModel<DbSchema["eventPayment"]> = {
                    eventId,
                    userId,
                    amountMinor: event.priceMinor,
                    currency: "NOK",
                    provider: "vipps",
                    providerPaymentId: vippsReference,
                    status: "pending",
                };

                [payment] = await db
                    .insert(schema.eventPayment)
                    .values(newPayment)
                    .returning();
            }
        } catch (error) {
            throw new HTTPException(500, {
                message: `Failed to initiate Vipps payment: ${error instanceof Error ? error.message : "Unknown error"}`,
            });
        }

        if (!payment) {
            throw new HTTPException(409, {
                message: "A pending payment already exists for this event",
            });
        }

        return c.json(
            {
                eventId: payment.eventId,
                userId: payment.userId,
                checkoutUrl,
                amount: event.priceMinor,
                currency: "NOK",
            },
            201,
        );
    },
);
