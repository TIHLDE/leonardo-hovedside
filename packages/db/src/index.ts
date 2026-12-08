import { type NodePgDatabase, drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { relations } from "./relations";
import * as schema from "./schema";

export type DbTimeouts = {
    lockTimeoutMs?: number;
    statementTimeoutMs?: number;
    idleInTransactionTimeoutMs?: number;
    connectionTimeoutMs?: number;
    idleTimeoutMs?: number;
    minConnections?: number;
};

export const REQUEST_TIMEOUTS = {
    lockTimeoutMs: 5_000,
    statementTimeoutMs: 15_000,
    idleInTransactionTimeoutMs: 30_000,
    connectionTimeoutMs: 5_000,
    idleTimeoutMs: 60_000,
    minConnections: 4,
} as const satisfies DbTimeouts;

const POOL_MAX = 25;

export const DISABLED_TIMEOUTS = {
    lockTimeoutMs: 0,
    statementTimeoutMs: 0,
    idleInTransactionTimeoutMs: 0,
    connectionTimeoutMs: 0,
    idleTimeoutMs: 10_000,
    minConnections: 0,
} as const satisfies DbTimeouts;

function buildOptions(timeouts: DbTimeouts): string {
    const {
        lockTimeoutMs = REQUEST_TIMEOUTS.lockTimeoutMs,
        statementTimeoutMs = REQUEST_TIMEOUTS.statementTimeoutMs,
        idleInTransactionTimeoutMs = REQUEST_TIMEOUTS.idleInTransactionTimeoutMs,
    } = timeouts;

    return [
        `-c lock_timeout=${lockTimeoutMs}`,
        `-c statement_timeout=${statementTimeoutMs}`,
        `-c idle_in_transaction_session_timeout=${idleInTransactionTimeoutMs}`,
    ].join(" ");
}

function attachErrorHandler(pool: Pool): Pool {
    pool.on("error", (error) => {
        console.error("Postgres pool error on an idle client:", error);
    });
    return pool;
}

const SATURATION_SAMPLE_MS = 2_000;

const SATURATION_REPEAT_MS = 30_000;

const SATURATION_MIN_MS = 10_000;

function watchSaturation(pool: Pool): Pool {
    const max = pool.options.max ?? 10;
    let saturatedSince: number | null = null;
    let lastWarnedAt = 0;
    let warned = false;
    let peakWaiting = 0;

    const timer = setInterval(() => {
        const waiting = pool.waitingCount;
        const saturated = waiting > 0 && pool.totalCount >= max;
        const now = Date.now();

        if (saturated) {
            saturatedSince ??= now;
            peakWaiting = Math.max(peakWaiting, waiting);

            const heldFor = now - saturatedSince;
            const due = warned
                ? now - lastWarnedAt >= SATURATION_REPEAT_MS
                : heldFor >= SATURATION_MIN_MS;

            if (due) {
                lastWarnedAt = now;
                warned = true;
                console.warn(
                    `Postgres pool saturated: all ${max} connections busy, ${waiting} request(s) queueing, ` +
                        `${Math.round(heldFor / 1000)}s so far. ` +
                        "Something is holding connections open — look for long-running queries and lock waits.",
                );
            }
            return;
        }

        if (saturatedSince !== null) {
            if (warned) {
                console.warn(
                    `Postgres pool recovered after ${Math.round((now - saturatedSince) / 1000)}s, ` +
                        `peak queue ${peakWaiting} request(s).`,
                );
            }
            saturatedSince = null;
            lastWarnedAt = 0;
            warned = false;
            peakWaiting = 0;
        }
    }, SATURATION_SAMPLE_MS);

    timer.unref?.();
    return pool;
}

export function createDb(config: {
    connectionString?: string;
    pool?: Pool;
    timeouts?: DbTimeouts;
}): NodePgDatabase<typeof relations> {
    const defaultConfig = { relations } as const;

    const { connectionString, pool, timeouts = {} } = config;

    if (pool) {
        return drizzle({
            client: watchSaturation(attachErrorHandler(pool)),
            ...defaultConfig,
        });
    }

    if (connectionString) {
        const {
            connectionTimeoutMs = REQUEST_TIMEOUTS.connectionTimeoutMs,
            idleTimeoutMs = REQUEST_TIMEOUTS.idleTimeoutMs,
            minConnections = REQUEST_TIMEOUTS.minConnections,
        } = timeouts;

        return drizzle({
            client: watchSaturation(
                attachErrorHandler(
                    new Pool({
                        connectionString,
                        options: buildOptions(timeouts),
                        connectionTimeoutMillis: connectionTimeoutMs,
                        idleTimeoutMillis: idleTimeoutMs,
                        min: minConnections,
                        max: POOL_MAX,
                    }),
                ),
            ),
            ...defaultConfig,
        });
    }

    throw new Error(
        "createDb requires either a connectionString or pool parameter",
    );
}

export { relations, schema };

export type DbSchema = typeof schema;

export type DbRelations = typeof relations;

export type DbTransaction = Parameters<
    Parameters<NodePgDatabase<typeof relations>["transaction"]>[0]
>[0];
