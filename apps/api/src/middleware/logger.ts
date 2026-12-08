import type { Context } from "hono";
import { routePath } from "hono/route";
import { every } from "hono/combine";
import { createMiddleware } from "hono/factory";
import { requestId as requestIdMiddleware } from "hono/request-id";
import { getClientInfo } from "~/lib/client-info";
import { logger as rootLogger, type LoggerType } from "~/lib/logger";
export type { LoggerType } from "~/lib/logger";

const isAnonymousReportPath = (path: string) =>
    path === "/api/whistleblowing" || path.startsWith("/api/whistleblowing/");

export const pinoLoggerMiddleware = every(
    requestIdMiddleware(),
    async (c, next) => {
        const requestId = c.var.requestId;
        const method = c.req.method;
        const url = c.req.path;

        const route = routePath(c, -1);

        const logger = rootLogger.child({
            requestId,
            request: {
                method,
                url,
                route,
            },
            ...(isAnonymousReportPath(url) ? {} : { client: getClientInfo(c) }),
        });
        c.set("logger", logger);

        logger.info(`--> ${method} ${url}`);
        const start = Date.now();
        await next();
        const elapsed = Date.now() - start;
        const finalLogger: LoggerType = c.get("logger");
        finalLogger
            .child({ elapsedMs: elapsed, status: c.res.status })
            .info(`<-- ${method} ${url} (elapsed: ${elapsed}ms)`);
    },
);

export const appendLoggerData = (data: object | ((c: Context) => object)) =>
    createMiddleware(async (c, next) => {
        const logger: LoggerType = c.get("logger");
        const newData = typeof data === "function" ? data(c) : data;
        c.set("logger", logger.child(newData));
        await next();
    });
