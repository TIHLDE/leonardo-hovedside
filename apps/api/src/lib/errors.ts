import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import z from "zod";
import { env } from "./env";
import { logger as rootLogger, type LoggerType } from "./logger";

export class ValidationError extends Error {
    public readonly details?: unknown;

    constructor(message: string, details?: unknown) {
        super(message);
        this.name = "ValidationError";
        this.details = details;
    }
}

export const httpAppExceptionSchema = z.object({
    status: z.number().describe("The HTTP status code").meta({ example: 401 }),
    message: z.string().describe("The error message"),
    meta: z.any().describe("Additional metadata about the error").optional(),
});

export type HttpAppExceptionData = z.infer<typeof httpAppExceptionSchema>;

export class HTTPAppException extends HTTPException {
    public providedMessage: string;
    public meta?: unknown;

    constructor(data: HttpAppExceptionData) {
        const { status } = data;
        super(status as ContentfulStatusCode, {
            message: data.message,
            res: new Response(
                JSON.stringify(httpAppExceptionSchema.parse(data)),
                {
                    status,
                    headers: { "Content-Type": "application/json" },
                },
            ),
        });

        this.providedMessage = data.message;
        this.meta = data.meta;
    }

    public static BadRequest(message = "Bad request", meta?: unknown) {
        return new HTTPAppException({ status: 400, message, meta });
    }

    public static Unauthorized(message = "Authentication required") {
        return new HTTPAppException({ status: 401, message });
    }

    public static Forbidden(
        message = "You don't have permission to access this resource",
    ) {
        return new HTTPAppException({ status: 403, message });
    }

    public static NotFound(resource = "Resource") {
        return new HTTPAppException({
            status: 404,
            message: `${resource} not found`,
        });
    }

    public static Conflict(message = "Resource already exists") {
        return new HTTPAppException({ status: 409, message });
    }

    public static ValidationError(
        message = "Validation failed",
        errors?: unknown,
    ) {
        return new HTTPAppException({
            status: 422,
            message,
            meta: errors,
        });
    }

    public static InternalError(message = "Internal server error") {
        return new HTTPAppException({ status: 500, message });
    }
}

const PG_UNIQUE_VIOLATION = "23505";

function isUniqueViolation(err: unknown): boolean {
    let current: unknown = err;
    for (let depth = 0; current && depth < 5; depth++) {
        if (
            typeof current === "object" &&
            (current as { code?: unknown }).code === PG_UNIQUE_VIOLATION
        ) {
            return true;
        }
        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

const STORAGE_FULL_ERROR_NAMES = new Set([
    "QuotaExceeded",
    "InsufficientStorage",
]);

export function isStorageQuotaExceeded(err: unknown): boolean {
    let current: unknown = err;
    for (let depth = 0; current && depth < 5; depth++) {
        const candidate = current as {
            name?: unknown;
            Code?: unknown;
            $metadata?: { httpStatusCode?: unknown };
        };

        if (
            (typeof candidate.name === "string" &&
                STORAGE_FULL_ERROR_NAMES.has(candidate.name)) ||
            (typeof candidate.Code === "string" &&
                STORAGE_FULL_ERROR_NAMES.has(candidate.Code)) ||
            candidate.$metadata?.httpStatusCode === 507
        ) {
            return true;
        }

        current = (current as { cause?: unknown }).cause;
    }
    return false;
}

export function globalErrorHandler(err: Error, c: Context): Response {
    const logger: LoggerType = c.get("logger") ?? rootLogger;
    if (err instanceof HTTPAppException) {
        const response = err.getResponse();
        if (response.status >= 500)
            logger.error(
                { event: "http.error", err, status: response.status },
                err.message,
            );
        return response;
    }

    if (err instanceof ValidationError) {
        const response: HttpAppExceptionData = {
            status: 422,
            message: err.message,
            meta: err.details,
        };
        return c.json(response, 422);
    }

    if (err instanceof z.ZodError) {
        const response: HttpAppExceptionData = {
            status: 422,
            message: "Validation failed",
            meta: err.issues.map((issue) => ({
                path: issue.path.join("."),
                message: issue.message,
            })),
        };
        return c.json(response, 422);
    }

    if (err instanceof HTTPException) {
        if (err.status >= 500)
            logger.error(
                { event: "http.error", err, status: err.status },
                err.message,
            );
        const response: HttpAppExceptionData = {
            status: err.status,
            message: err.message || "An error occurred",
        };
        return c.json(response, err.status);
    }

    if (isUniqueViolation(err)) {
        logger.error(
            { event: "http.error", err, status: 409 },
            "Unique constraint violation reached the handler",
        );
        const response: HttpAppExceptionData = {
            status: 409,
            message: "Ressursen finnes allerede",
        };
        return c.json(response, 409);
    }

    if (isStorageQuotaExceeded(err)) {
        logger.error(
            { event: "http.error", err, status: 507 },
            "Object storage is out of space",
        );
        const response: HttpAppExceptionData = {
            status: 507,
            message:
                "Lagringen er full, så filen ble ikke lagret. Si fra til Teknologiminister.",
        };
        return c.json(response, 507);
    }

    logger.error({ event: "http.error", err, status: 500 }, "Unhandled error");

    const response: HttpAppExceptionData = {
        status: 500,
        message:
            env.NODE_ENV === "production"
                ? "Internal server error"
                : err.message || "Internal server error",
        meta: env.NODE_ENV === "production" ? undefined : { stack: err.stack },
    };
    return c.json(response, 500);
}

export function notFoundHandler(c: Context): Response {
    const response: HttpAppExceptionData = {
        status: 404,
        message: `Route not found: ${c.req.method} ${c.req.path}`,
    };
    return c.json(response, 404);
}
