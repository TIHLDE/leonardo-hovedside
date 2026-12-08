import type { MiddlewareHandler } from "hono";
import {
    type DescribeRouteOptions,
    describeRoute as _describeRoute,
    resolver,
    uniqueSymbol,
} from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import type { StatusCode } from "hono/utils/http-status";
import { type ZodType, z } from "zod/v4";
import { HTTPAppException, httpAppExceptionSchema } from "./errors";

const tags = [
    "account-link",
    "admin",
    "api-keys",
    "applications",
    "assets",
    "banners",
    "companies",
    "emails",
    "events",
    "feedback",
    "forms",
    "groups",
    "fines",
    "institutes",
    "gallery",
    "jobs",
    "laws",
    "meta",
    "news",
    "notifications",
    "overheard",
    "payments",
    "positions",
    "roles",
    "strikes",
    "toddel",
    "users",
    "webhooks",
    "whistleblowing",
] as const;

type CustomDescribeRouteOptions = {
    operationId: string;
    summary: string;
    description: string;
    tags: (typeof tags)[number][];
} & DescribeRouteOptions;

type AdditionalDescribeRouteOptions = Omit<
    DescribeRouteOptions,
    keyof CustomDescribeRouteOptions
>;

type ResponsesType = NonNullable<DescribeRouteOptions["responses"]>;
type OutputOptions = ResponsesType[keyof ResponsesType];

export class RouteDescriptorBuilder {
    private options: CustomDescribeRouteOptions;

    constructor(options: CustomDescribeRouteOptions) {
        this.options = options;
    }

    public response({
        statusCode,
        description,
        options = {},
    }: {
        statusCode: StatusCode;
        description: string;
        options?: AdditionalDescribeRouteOptions;
    }) {
        this.options.responses = {
            ...this.options.responses,
            [statusCode]: {
                description,
                ...options,
            },
        };

        return this;
    }

    public schemaResponse({
        statusCode,
        schema,
        description,
        options = {},
    }: {
        statusCode: StatusCode;
        schema: ZodType & SchemaTag;
        description: string;
        options?: AdditionalDescribeRouteOptions & {
            mediaType?: string;
        };
    }) {
        const desc = description || undefined;
        const { mediaType = "application/json", ...rest } = options;
        const content =
            schema == null
                ? undefined
                : {
                      content: {
                          [mediaType]: {
                              schema: resolver(schema),
                          },
                      },
                  };

        this.options.responses = {
            ...this.options.responses,
            [statusCode]: {
                description: desc,
                ...rest,
                ...content,
            },
        };

        return this;
    }

    public badRequest({
        description = "",
        options = {},
    }: {
        description?: string;
        options?: Omit<OutputOptions, "description">;
    } = {}) {
        return this.response({
            statusCode: 400,
            description: description
                ? `Bad Request - ${description}`
                : "Bad Request",
            options,
        });
    }

    public notFound({
        description = "",
        options = {},
    }: {
        description?: string;
        options?: Omit<OutputOptions, "description">;
    } = {}) {
        return this.response({
            statusCode: 404,
            description: description
                ? `Not Found - ${description}`
                : "Not Found",
            options,
        });
    }

    public forbidden({
        description = "",
        options = {},
    }: {
        description?: string;
        options?: Omit<OutputOptions, "description">;
    } = {}) {
        return this.response({
            statusCode: 403,
            description: description
                ? `Forbidden - ${description}`
                : "Forbidden",
            options,
        });
    }

    public unauthorized({
        description = "",
        options = {},
    }: {
        description?: string;
        options?: Omit<OutputOptions, "description">;
    } = {}) {
        return this.response({
            statusCode: 401,
            description: description
                ? `Unauthorized - ${description}`
                : "Unauthorized",
            options,
        });
    }

    public errorResponses(errors: Error[]) {
        for (const error of errors) {
            if (error instanceof HTTPAppException) {
                this.schemaResponse({
                    statusCode: error.status as StatusCode,
                    schema: Schema("HTTPAppException", httpAppExceptionSchema),
                    description: error.providedMessage,
                });
                continue;
            }

            if (error instanceof HTTPException) {
                this.response({
                    statusCode: error.status as StatusCode,
                    description: error.message,
                    options: {
                        content: {
                            "text/plain": {
                                schema: resolver(z.string()),
                            },
                        },
                    },
                });
            }
        }
        return this;
    }

    public build() {
        return _describeRoute(this.options);
    }

    public getSpec() {
        return this.options;
    }
}

export function describeRoute(options: CustomDescribeRouteOptions) {
    return new RouteDescriptorBuilder(options);
}

export function describeMiddlewareRoute() {
    return new RouteDescriptorBuilder({} as CustomDescribeRouteOptions);
}

export function describeMiddleware<T extends MiddlewareHandler>(
    middleware: T,
    spec: DescribeRouteOptions,
): T {
    return Object.assign(middleware, {
        [uniqueSymbol]: {
            spec,
        },
    });
}

declare const _schemaTag: unique symbol;

export type SchemaTag = {
    readonly [_schemaTag]: true;
};

export function Schema<T extends z.ZodType>(name: string, schema: T) {
    return schema.meta({ ref: name }) as T & SchemaTag;
}
