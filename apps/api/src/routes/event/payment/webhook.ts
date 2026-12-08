import { schema } from "@leonardo/db";
import { and, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flagPayment } from "~/lib/event/payment";
import { describeRoute } from "~/lib/openapi";
import { route } from "../../../lib/route";
import {
    capturePayment,
    getPaymentDetails,
    verifyVippsWebhookRequest,
} from "../../../lib/vipps";

export interface WebhookPayload {
    msn: string;
    reference: string;
    pspReference: string;
    name: string;
    amount: Amount;
    timestamp: Date;
    idempotencyKey: string | null;
    success: boolean;
}

export interface Amount {
    currency: string;
    value: number;
}

export const paymentWebhookRoute = route().post(
    "/payment/webhook",
    describeRoute({
        tags: ["payments", "webhooks"],
        summary: "Vipps payment webhook",
        operationId: "handlePaymentWebhook",
        description:
            "Webhook endpoint for Vipps to notify about payment status changes. Updates payment record based on Vipps payment state. A reference no payment holds, such as one replaced by a restarted checkout, is acknowledged without changing anything.",
    })
        .response({
            statusCode: 200,
            description: "Webhook processed successfully",
        })
        .badRequest({ description: "Invalid webhook payload" })
        .response({
            statusCode: 401,
            description: "Invalid webhook signature",
        })
        .build(),
    async (c) => {
        const rawBody = await c.req.text();

        const isAuthentic = await verifyVippsWebhookRequest(c, rawBody);
        if (!isAuthentic) {
            throw new HTTPException(401, {
                message: "Invalid webhook signature",
            });
        }

        const body = JSON.parse(rawBody) as WebhookPayload;
        const { db } = c.get("ctx");

        const { reference } = body;

        if (!reference) {
            throw new HTTPException(400, {
                message: "Missing payment reference in webhook payload",
            });
        }

        const payment = await db.query.eventPayment.findFirst({
            where: { providerPaymentId: reference },
        });

        if (!payment) {
            console.warn(
                `Webhook for reference ${reference}, which no payment holds`,
            );
            return c.json({ message: "No payment holds this reference" }, 200);
        }

        try {
            const vippsPayment = await getPaymentDetails(reference);

            const { capturedAmount, refundedAmount } = vippsPayment.aggregate;

            let newStatus: "pending" | "paid" | "refunded" | "failed" =
                "pending";
            let paymentReceived = false;

            if (
                refundedAmount.value > 0 &&
                refundedAmount.value >= capturedAmount.value
            ) {
                newStatus = "refunded";
            } else {
                switch (vippsPayment.state) {
                    case "AUTHORIZED":
                        if (capturedAmount.value < payment.amountMinor) {
                            await capturePayment({
                                reference,
                                amount: payment.amountMinor,
                                currency: payment.currency,
                            });
                        }
                        newStatus = "paid";
                        paymentReceived = true;
                        break;
                    case "TERMINATED":
                        if (capturedAmount.value > 0) {
                            newStatus = "paid";
                            paymentReceived = true;
                        } else {
                            newStatus = "failed";
                        }
                        break;
                    case "ABORTED":
                        newStatus = "failed";
                        break;
                    case "CREATED":
                        newStatus = "pending";
                        break;
                    case "EXPIRED":
                        newStatus = "failed";
                        break;
                }
            }

            const [updated] = await db
                .update(schema.eventPayment)
                .set({
                    status: newStatus,
                    receivedPaymentAt:
                        payment.receivedPaymentAt ??
                        (paymentReceived ? new Date() : null),
                })
                .where(
                    and(
                        eq(schema.eventPayment.id, payment.id),
                        eq(schema.eventPayment.providerPaymentId, reference),
                    ),
                )
                .returning({ id: schema.eventPayment.id });

            if (!updated) {
                return c.json(
                    { message: "No payment holds this reference" },
                    200,
                );
            }

            if (newStatus === "paid") {
                const registration = await db.query.eventRegistration.findFirst(
                    {
                        columns: { status: true },
                        where: {
                            eventId: payment.eventId,
                            userId: payment.userId,
                        },
                    },
                );

                const stranded =
                    !registration || registration.status === "cancelled";

                if (stranded) {
                    await flagPayment(
                        c.get("ctx"),
                        payment.id,
                        "paid_without_spot",
                    );
                    console.warn(
                        `Payment ${payment.id} completed for user ${payment.userId} on event ${payment.eventId}, ` +
                            `but their registration is ${registration?.status ?? "missing"} — flagged for an organiser.`,
                    );
                }
            }

            return c.json(
                {
                    message: "Webhook processed successfully",
                    eventId: payment.eventId,
                    userId: payment.userId,
                    status: newStatus,
                },
                200,
            );
        } catch (error) {
            throw new HTTPException(500, {
                message: `Failed to process webhook: ${error instanceof Error ? error.message : "Unknown error"}`,
            });
        }
    },
);
