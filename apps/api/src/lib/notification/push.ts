import { chunk } from "es-toolkit";
import { fetchWithTimeout } from "@leonardo/core/http";
import { schema } from "@leonardo/db";
import {
    PUSH_QUEUE_NAME,
    type QueueJob,
    type WorkerLike,
} from "@leonardo/core/services/queue";
import { inArray } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { env } from "../env";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const EXPO_PUSH_CHUNK_SIZE = 100;

export type PushJobData = {
    userId: string;
    title: string;
    body: string;
    link?: string | null;
    notificationId?: string | null;
};

type ExpoPushMessage = {
    to: string;
    title: string;
    body: string;
    data: { link?: string | null; notificationId?: string | null };
    sound: "default";
    channelId: "default";
};

type ExpoPushTicket = {
    status: "ok" | "error";
    id?: string;
    message?: string;
    details?: { error?: string };
};

export async function enqueuePushNotification(
    data: PushJobData,
    ctx: AppContext,
): Promise<void> {
    await ctx.queue
        .getQueue<PushJobData>(PUSH_QUEUE_NAME)
        .add("send-push", data);
}

export async function enqueuePushNotifications(
    entries: PushJobData[],
    ctx: AppContext,
): Promise<void> {
    if (entries.length === 0) return;

    await ctx.queue.getQueue<PushJobData>(PUSH_QUEUE_NAME).addBulk(
        entries.map((data) => ({
            name: "send-push",
            data,
        })),
    );
}

export async function deliverPushNotification(
    data: PushJobData,
    ctx: AppContext,
): Promise<void> {
    const devices = await ctx.db.query.notificationDevice.findMany({
        where: { userId: data.userId },
        columns: { token: true },
    });

    if (devices.length === 0) return;

    const messages: ExpoPushMessage[] = devices.map((device) => ({
        to: device.token,
        title: data.title,
        body: data.body,
        data: {
            link: data.link ?? null,
            notificationId: data.notificationId ?? null,
        },
        sound: "default",
        channelId: "default",
    }));

    const staleTokens: string[] = [];

    for (const batch of chunk(messages, EXPO_PUSH_CHUNK_SIZE)) {
        const tickets = await sendChunk(batch);

        tickets.forEach((ticket, index) => {
            if (ticket?.status !== "error") return;

            const token = batch[index]?.to;
            if (token && ticket.details?.error === "DeviceNotRegistered") {
                staleTokens.push(token);
                return;
            }

            console.error(
                `❌ Expo rejected a push notification: ${ticket.message ?? "unknown error"}`,
            );
        });
    }

    if (staleTokens.length > 0) {
        await ctx.db
            .delete(schema.notificationDevice)
            .where(inArray(schema.notificationDevice.token, staleTokens));
    }
}

async function sendChunk(chunk: ExpoPushMessage[]): Promise<ExpoPushTicket[]> {
    const response = await fetchWithTimeout(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(env.EXPO_ACCESS_TOKEN
                ? { Authorization: `Bearer ${env.EXPO_ACCESS_TOKEN}` }
                : {}),
        },
        body: JSON.stringify(chunk),
    });

    if (!response.ok) {
        throw new Error(
            `Expo push request failed: ${response.status} ${await response.text()}`,
        );
    }

    const payload = (await response.json()) as { data?: ExpoPushTicket[] };
    return payload.data ?? [];
}

export function startPushNotificationWorker(ctx: AppContext): WorkerLike {
    const worker = ctx.queue.createWorker<PushJobData, void>(
        PUSH_QUEUE_NAME,
        async (job: QueueJob<PushJobData>) => {
            await deliverPushNotification(job.data, ctx);
        },
    );

    worker.on("failed", (job, err) => {
        console.error(`❌ Push job ${job?.id} failed:`, err);
    });

    worker.on("error", (err) => {
        console.error("Push worker error:", err);
    });

    return worker;
}
