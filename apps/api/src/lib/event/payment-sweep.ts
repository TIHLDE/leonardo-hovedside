import type { AppContext } from "../ctx";
import { handlePaymentExpiration } from "./payment";

const SWEEP_BATCH_SIZE = 100;

export async function enforceExpiredPaymentDeadlines(
    ctx: AppContext,
): Promise<number> {
    const overdue = await ctx.db.query.eventPayment.findMany({
        columns: { id: true, eventId: true, userId: true },
        where: {
            status: "pending",
            expiresAt: { isNotNull: true, lte: new Date() },
        },
        orderBy: { expiresAt: "asc" },
        limit: SWEEP_BATCH_SIZE,
    });

    let handled = 0;

    for (const payment of overdue) {
        try {
            await handlePaymentExpiration(ctx, {
                eventId: payment.eventId,
                userId: payment.userId,
                paymentId: payment.id,
            });
            handled += 1;
        } catch (error) {
            console.error(
                `Error enforcing payment deadline for payment ${payment.id}:`,
                error,
            );
        }
    }

    return handled;
}
