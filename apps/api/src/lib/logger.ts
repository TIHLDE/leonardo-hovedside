import { format } from "node:util";
import { writeSync } from "node:fs";
import { pino, stdSerializers, destination } from "pino";

const LOGGED_ERROR_FIELDS = [
    "code",
    "constraint",
    "table",
    "status",
    "statusCode",
] as const;

const MAX_CAUSE_DEPTH = 3;

function serializeErrorAtDepth(value: unknown, depth: number): object {
    if (!(value instanceof Error)) {
        return { type: "NonError", message: format(value) };
    }

    const { type, message, stack } = stdSerializers.err(value);
    const serialized: Record<string, unknown> = { type, message, stack };

    for (const field of LOGGED_ERROR_FIELDS) {
        const fieldValue = (value as unknown as Record<string, unknown>)[field];
        if (fieldValue !== undefined) serialized[field] = fieldValue;
    }

    if (value.cause instanceof Error && depth < MAX_CAUSE_DEPTH) {
        serialized.cause = serializeErrorAtDepth(value.cause, depth + 1);
    }

    return serialized;
}

export function serializeError(value: unknown): object {
    return serializeErrorAtDepth(value, 0);
}

const { NODE_ENV } = process.env;
const isDev = NODE_ENV === "development";
export const logger = pino(
    {
        level: NODE_ENV === "test" ? "silent" : isDev ? "debug" : "info",
        timestamp: pino.stdTimeFunctions.isoTime,
        base: {
            pid: process.pid,
            service: "leonardo-api",
            version: process.env.APP_VERSION || "unknown",
            commit: process.env.GIT_SHA || "unknown",
        },
        serializers: { err: serializeError },
        ...(isDev
            ? {
                  transport: {
                      target: "pino-pretty",
                      options: { colorize: true },
                  },
              }
            : {}),
    },
    ...(isDev ? [] : [destination({ dest: 1, sync: true })]),
);

export type LoggerType = typeof logger;

function writeLog(write: () => void): void {
    try {
        write();
    } catch {
        if (NODE_ENV === "test") return;
        try {
            writeSync(
                1,
                "Could not write log record; original details unavailable\n",
            );
        } catch {}
    }
}

let installed = false;
export function installErrorInterceptors() {
    if (installed) return;
    installed = true;

    for (const method of ["log", "warn", "error"] as const) {
        const level = method === "log" ? "info" : method;
        console[method] = (...args: unknown[]) =>
            writeLog(() => {
                const errors = args.filter((arg) => arg instanceof Error);
                const messageArgs = args.map((arg) =>
                    arg instanceof Error ? arg.message : arg,
                );

                logger[level](
                    {
                        event: `console.${method}`,
                        ...(errors.length ? { err: errors[0] } : {}),
                        ...(errors.length > 1
                            ? { errors: errors.slice(1).map(serializeError) }
                            : {}),
                    },
                    format(...messageArgs),
                );
            });
    }

    process.on("unhandledRejection", (reason) =>
        writeLog(() => {
            logger.error(
                { event: "process.unhandledRejection", err: reason },
                "Unhandled promise rejection",
            );
        }),
    );
    process.on("uncaughtException", (error) =>
        writeLog(() => {
            logger.error(
                { event: "process.uncaughtException", err: error },
                "Uncaught exception",
            );
        }),
    );
    process.on("warning", (warning) =>
        writeLog(() => {
            logger.warn(
                { event: "process.warning", err: warning },
                warning.message,
            );
        }),
    );
}
