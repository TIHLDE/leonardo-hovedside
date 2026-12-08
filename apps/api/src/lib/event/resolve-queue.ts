import {
    REGISTRATION_QUEUE_NAME,
    type QueueJob,
    type WorkerLike,
} from "@leonardo/core/services/queue";
import type { AppContext } from "../ctx";
import { resolveRegistrationsForEvent } from "./resolve-registration";

export type RegistrationResolveJobData = {
    eventId: string;
};

export async function enqueueRegistrationResolve(
    eventId: string,
    ctx: AppContext,
): Promise<void> {
    try {
        await ctx.queue
            .getQueue<RegistrationResolveJobData>(REGISTRATION_QUEUE_NAME)
            .add("resolve-registrations", { eventId });
    } catch (error) {
        console.error(
            `Could not enqueue registration resolve for event ${eventId}, leaving it to the cron:`,
            error,
        );
    }
}

export function startRegistrationResolveWorker(ctx: AppContext): WorkerLike {
    const worker = ctx.queue.createWorker<RegistrationResolveJobData, void>(
        REGISTRATION_QUEUE_NAME,
        async (job: QueueJob<RegistrationResolveJobData>) => {
            await resolveRegistrationsForEvent(job.data.eventId, ctx);
        },
    );

    worker.on("failed", (job, err) => {
        console.error(`❌ Registration resolve job ${job?.id} failed:`, err);
    });

    worker.on("error", (err) => {
        console.error("Registration resolve worker error:", err);
    });

    return worker;
}
