import {
    type RedisClient,
    createRedisClient,
} from "@leonardo/core/services/cache";
import { env } from "./env";

let redisInstance: RedisClient | null = null;

export async function getRedis(): Promise<RedisClient> {
    if (!redisInstance) {
        redisInstance = await createRedisClient(env.REDIS_URL);
    }
    return redisInstance;
}
