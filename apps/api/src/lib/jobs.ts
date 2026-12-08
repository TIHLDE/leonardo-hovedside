import { startQueuedEmailWorker } from "@leonardo/core/services/email";
import cron from "node-cron";
import { startAssetCleanupCron } from "./asset/worker";
import type { AppContext } from "./ctx";
import { sendEvaluationRemindersForEndedEvents } from "./event/evaluation-reminder";
import { processNoShowStrikesForEndedEvents } from "./event/no-show";
import { reviewPaymentsForStartedEvents } from "./event/payment-review";
import { enforceExpiredPaymentDeadlines } from "./event/payment-sweep";
import { startPaymentTimerWorker } from "./event/payment";
import { sendUpcomingRegistrationReminders } from "./event/registration-reminder";
import {
    enqueueRegistrationResolve,
    startRegistrationResolveWorker,
} from "./event/resolve-queue";
import { startPushNotificationWorker } from "./notification/push";
import { setupWebhooks } from "./vipps";

function startRegistrationResolverCron(ctx: AppContext): void {
    cron.schedule("*/5 * * * * *", async () => {
        try {
            const eventsWithPending =
                await ctx.db.query.eventRegistration.findMany({
                    where: { status: "pending" },
                    columns: {
                        eventId: true,
                    },
                });

            const eventIds = new Set(
                eventsWithPending.map((reg) => reg.eventId),
            );

            if (eventIds.size > 0) {
                console.log(
                    `🔄 Processing pending registrations for ${eventIds.size} event(s)`,
                );

                for (const eventId of eventIds) {
                    await enqueueRegistrationResolve(eventId, ctx);
                }
            }
        } catch (error) {
            console.error("Error in registration resolver cron:", error);
        }
    });

    console.log("⏰ Registration resolver cron started (runs every 5 seconds)");
}

function startNoShowStrikeCron(ctx: AppContext): void {
    cron.schedule("*/5 * * * *", async () => {
        try {
            await processNoShowStrikesForEndedEvents(ctx);
        } catch (error) {
            console.error("Error in no-show strike cron:", error);
        }
    });

    console.log("⏰ No-show strike cron started (runs every 5 minutes)");
}

function startEvaluationReminderCron(ctx: AppContext): void {
    cron.schedule("*/5 * * * *", async () => {
        try {
            await sendEvaluationRemindersForEndedEvents(ctx);
        } catch (error) {
            console.error("Error in evaluation reminder cron:", error);
        }
    });

    console.log("⏰ Evaluation reminder cron started (runs every 5 minutes)");
}

function startRegistrationReminderCron(ctx: AppContext): void {
    cron.schedule("* * * * *", async () => {
        try {
            await sendUpcomingRegistrationReminders(ctx);
        } catch (error) {
            console.error("Error in registration reminder cron:", error);
        }
    });

    console.log("⏰ Registration reminder cron started (runs every minute)");
}

function startPaymentReviewCron(ctx: AppContext): void {
    cron.schedule("*/5 * * * *", async () => {
        try {
            await reviewPaymentsForStartedEvents(ctx);
        } catch (error) {
            console.error("Error in payment review cron:", error);
        }
    });

    console.log("⏰ Payment review cron started (runs every 5 minutes)");
}

function startPaymentDeadlineSweepCron(ctx: AppContext): void {
    let running = false;

    cron.schedule("*/5 * * * *", async () => {
        if (running) return;
        running = true;
        try {
            const handled = await enforceExpiredPaymentDeadlines(ctx);
            if (handled > 0) {
                console.log(
                    `💸 Enforced ${handled} payment deadline(s) the queue missed`,
                );
            }
        } catch (error) {
            console.error("Error in payment deadline sweep cron:", error);
        } finally {
            running = false;
        }
    });

    console.log(
        "⏰ Payment deadline sweep cron started (runs every 5 minutes)",
    );
}

function setupVippsWebhooks(ctx: AppContext): void {
    setupWebhooks(ctx.db).catch((error: unknown) => {
        console.error("Could not set up Vipps webhook:", error);
    });
}

export function startBackgroundJobs(ctx: AppContext): void {
    setupVippsWebhooks(ctx);

    startQueuedEmailWorker(ctx.queue, ctx.emailDelivery);

    startPaymentTimerWorker(ctx);

    startRegistrationResolveWorker(ctx);

    startPushNotificationWorker(ctx);

    startRegistrationResolverCron(ctx);

    startAssetCleanupCron(ctx);

    startNoShowStrikeCron(ctx);

    startRegistrationReminderCron(ctx);

    startEvaluationReminderCron(ctx);

    startPaymentReviewCron(ctx);

    startPaymentDeadlineSweepCron(ctx);
}
