import { createHash, randomBytes } from "node:crypto";
import { managedApiKey as apiKeyTable } from "@leonardo/db/schema";
import { eq } from "drizzle-orm";
import type { AppContext } from "../ctx";
import { ValidationError } from "../errors";

export const API_KEY_PERMISSION_REGISTRY = {
    users: ["view", "create"],
    email: ["send"],
} as const;

export const API_KEY_EXTRA_PERMISSIONS = ["root"] as const;

type Registry = typeof API_KEY_PERMISSION_REGISTRY;

type Join<K extends string, V extends readonly string[]> = `${K}:${V[number]}`;

type PermissionFromRegistry = {
    [K in keyof Registry]: Join<K & string, Registry[K]>;
}[keyof Registry];

type ExtraPermission = (typeof API_KEY_EXTRA_PERMISSIONS)[number];

export type ApiKeyPermission = PermissionFromRegistry | ExtraPermission;

function flattenPermissionRegistry(registry: Registry): string[] {
    const names: string[] = [];
    for (const scope of Object.keys(registry)) {
        const actions = registry[scope as keyof Registry] as readonly string[];
        for (const action of actions) {
            names.push(`${scope}:${action}`);
        }
    }
    return names;
}

export const API_KEY_PERMISSIONS: readonly ApiKeyPermission[] = Object.freeze([
    ...flattenPermissionRegistry(API_KEY_PERMISSION_REGISTRY),
    ...API_KEY_EXTRA_PERMISSIONS,
] as ApiKeyPermission[]);

export const API_KEY_PERMISSIONS_SET = new Set<string>(
    API_KEY_PERMISSIONS as readonly string[],
);

export function isApiKeyPermission(name: string): name is ApiKeyPermission {
    return API_KEY_PERMISSIONS_SET.has(name);
}

export function validateApiKeyPermissions(
    permissions: string[],
): ApiKeyPermission[] {
    const invalid = permissions.filter((p) => !isApiKeyPermission(p));
    if (invalid.length > 0) {
        throw new ValidationError(
            `Invalid API key permissions: ${invalid.join(", ")}. Valid permissions are: ${Array.from(API_KEY_PERMISSIONS).join(", ")}`,
            {
                invalidPermissions: invalid,
            },
        );
    }
    return permissions as ApiKeyPermission[];
}

const API_KEY_PREFIX = "leonardo_";
const API_KEY_LENGTH = 32;
const PREFIX_DISPLAY_LENGTH = 14;

function generateApiKey(): string {
    const randomBytesBuffer = randomBytes(API_KEY_LENGTH);
    const base64url = randomBytesBuffer
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=/g, "");
    return `${API_KEY_PREFIX}${base64url}`;
}

function hashApiKey(key: string): string {
    return createHash("sha256").update(key).digest("hex");
}

function extractPrefix(key: string): string {
    return key.slice(0, PREFIX_DISPLAY_LENGTH);
}

export interface ApiKey {
    id: string;
    name: string;
    description: string;
    keyPrefix: string;
    createdById: string | null;
    lastUsedAt: Date | null;
    permissions: ApiKeyPermission[];
    metadata: Record<string, unknown> | null;
    createdAt: Date;
    updatedAt: Date;
}

export interface CreateApiKeyParams {
    name: string;
    description: string;
    permissions: string[];
    metadata?: Record<string, unknown>;
    createdById?: string;
}

export interface CreateApiKeyResult extends ApiKey {
    key: string;
}

export interface UpdateApiKeyParams {
    name?: string;
    description?: string;
    permissions?: string[];
    metadata?: Record<string, unknown>;
}

export interface ValidateApiKeyResult {
    valid: boolean;
    apiKey?: ApiKey;
}

export interface ApiKeyService {
    create(params: CreateApiKeyParams): Promise<CreateApiKeyResult>;
    list(): Promise<ApiKey[]>;
    getById(id: string): Promise<ApiKey | null>;
    update(id: string, params: UpdateApiKeyParams): Promise<ApiKey>;
    regenerate(id: string): Promise<CreateApiKeyResult>;
    delete(id: string): Promise<void>;
    validate(key: string): Promise<ValidateApiKeyResult>;
}

function parsePermissions(permissionsJson: string): ApiKeyPermission[] {
    try {
        const parsed = JSON.parse(permissionsJson);
        if (!Array.isArray(parsed)) {
            throw new Error("Permissions must be an array");
        }
        return validateApiKeyPermissions(parsed);
    } catch (error) {
        throw new Error(
            `Failed to parse API key permissions: ${error instanceof Error ? error.message : String(error)}`,
        );
    }
}

function parseMetadata(
    metadataJson: string | null,
): Record<string, unknown> | null {
    if (!metadataJson) return null;
    try {
        return JSON.parse(metadataJson) as Record<string, unknown>;
    } catch (error) {
        throw new Error(
            `Failed to parse API key metadata: ${error instanceof Error ? error.message : String(error)}`,
        );
    }
}

function mapToApiKey(row: typeof apiKeyTable.$inferSelect): ApiKey {
    return {
        id: row.id,
        name: row.name,
        description: row.description,
        keyPrefix: row.keyPrefix,
        createdById: row.createdById,
        lastUsedAt: row.lastUsedAt,
        permissions: parsePermissions(row.permissions),
        metadata: parseMetadata(row.metadata),
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
    };
}

export function createApiKeyService(ctx: AppContext): ApiKeyService {
    const { db } = ctx;

    return {
        async create(params: CreateApiKeyParams): Promise<CreateApiKeyResult> {
            const validatedPermissions = validateApiKeyPermissions(
                params.permissions,
            );

            const key = generateApiKey();
            const keyHash = hashApiKey(key);
            const keyPrefix = extractPrefix(key);

            const [inserted] = await db
                .insert(apiKeyTable)
                .values({
                    name: params.name,
                    description: params.description,
                    keyHash,
                    keyPrefix,
                    createdById: params.createdById ?? null,
                    permissions: JSON.stringify(validatedPermissions),
                    metadata: params.metadata
                        ? JSON.stringify(params.metadata)
                        : null,
                })
                .returning();

            if (!inserted) {
                throw new Error("Failed to create API key");
            }

            return {
                ...mapToApiKey(inserted),
                key,
            };
        },

        async list(): Promise<ApiKey[]> {
            const rows = await db.select().from(apiKeyTable);
            return rows.map(mapToApiKey);
        },

        async getById(id: string): Promise<ApiKey | null> {
            const [row] = await db
                .select()
                .from(apiKeyTable)
                .where(eq(apiKeyTable.id, id))
                .limit(1);

            if (!row) return null;
            return mapToApiKey(row);
        },

        async update(id: string, params: UpdateApiKeyParams): Promise<ApiKey> {
            const updates: Partial<typeof apiKeyTable.$inferInsert> = {};

            if (params.name !== undefined) updates.name = params.name;
            if (params.description !== undefined)
                updates.description = params.description;
            if (params.permissions !== undefined) {
                const validatedPermissions = validateApiKeyPermissions(
                    params.permissions,
                );
                updates.permissions = JSON.stringify(validatedPermissions);
            }
            if (params.metadata !== undefined) {
                updates.metadata = params.metadata
                    ? JSON.stringify(params.metadata)
                    : null;
            }

            const [updated] = await db
                .update(apiKeyTable)
                .set(updates)
                .where(eq(apiKeyTable.id, id))
                .returning();

            if (!updated) {
                throw new Error(`API key with id ${id} not found`);
            }

            return mapToApiKey(updated);
        },

        async regenerate(id: string): Promise<CreateApiKeyResult> {
            const key = generateApiKey();
            const keyHash = hashApiKey(key);
            const keyPrefix = extractPrefix(key);

            const [updated] = await db
                .update(apiKeyTable)
                .set({ keyHash, keyPrefix })
                .where(eq(apiKeyTable.id, id))
                .returning();

            if (!updated) {
                throw new Error(`API key with id ${id} not found`);
            }

            return {
                ...mapToApiKey(updated),
                key,
            };
        },

        async delete(id: string): Promise<void> {
            await db.delete(apiKeyTable).where(eq(apiKeyTable.id, id));
        },

        async validate(key: string): Promise<ValidateApiKeyResult> {
            const keyHash = hashApiKey(key);

            const [row] = await db
                .select()
                .from(apiKeyTable)
                .where(eq(apiKeyTable.keyHash, keyHash))
                .limit(1);

            if (!row) {
                return { valid: false };
            }

            const [updated] = await db
                .update(apiKeyTable)
                .set({ lastUsedAt: new Date() })
                .where(eq(apiKeyTable.id, row.id))
                .returning();

            if (!updated) {
                throw new Error("Failed to update lastUsedAt for API key");
            }

            return {
                valid: true,
                apiKey: mapToApiKey(updated),
            };
        },
    };
}
