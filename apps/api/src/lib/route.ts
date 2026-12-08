import { Hono } from "hono";
import type { LoggerType } from "~/middleware/logger";
import type { AppContext, AppServices } from "./ctx";

type Variables = {
    ctx: AppContext;
    service: AppServices;
    logger: LoggerType;
};

export const route = () => {
    return new Hono<{ Variables: Variables }>();
};
