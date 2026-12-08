import { expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

integrationTest(
    "Full CRUD workflow with all endpoints",
    async ({ ctx }) => {
        const { db } = ctx;

        const testUser = await ctx.utils.createTestUser();
        await ctx.utils.giveUserPermissions(testUser, [
            "api-keys:view",
            "api-keys:create",
            "api-keys:update",
            "api-keys:delete",
            "users:view",
            "users:create",
        ]);

        const client = await ctx.utils.clientForUser(testUser);

        const createResponse = await client.api["api-keys"].$post({
            json: {
                name: "Test Integration Key",
                description: "Used for integration testing",
                permissions: ["users:create", "users:view"],
                metadata: {
                    environment: "test",
                    service: "integration-test",
                },
            },
        });

        expect(createResponse.status).toBe(201);

        const createdKey = await createResponse.json();
        expect(createdKey).toMatchObject({
            name: "Test Integration Key",
            description: "Used for integration testing",
            permissions: ["users:create", "users:view"],
            metadata: {
                environment: "test",
                service: "integration-test",
            },
            createdById: testUser.id,
        });

        expect(createdKey.key).toBeDefined();
        expect(createdKey.key).toMatch(/^leonardo_/);
        expect(createdKey.keyPrefix).toBe(createdKey.key.substring(0, 14));

        const apiKeyId = createdKey.id;
        const fullKey = createdKey.key;

        const validateResponse = await client.api["api-keys"].validate.$post({
            json: {
                key: fullKey,
            },
        });

        expect(validateResponse.status).toBe(200);

        const validationResult = await validateResponse.json();
        expect(validationResult.valid).toBe(true);
        expect(validationResult.apiKey).toBeDefined();
        expect(validationResult.apiKey).toMatchObject({
            id: apiKeyId,
            name: "Test Integration Key",
            permissions: ["users:create", "users:view"],
        });

        expect(validationResult.apiKey?.lastUsedAt).not.toBeNull();

        const invalidValidateResponse = await client.api[
            "api-keys"
        ].validate.$post({
            json: {
                key: "leonardo_invalidkeyhere",
            },
        });

        expect(invalidValidateResponse.status).toBe(200);

        const invalidResult = await invalidValidateResponse.json();
        expect(invalidResult.valid).toBe(false);
        expect(invalidResult.apiKey).toBeUndefined();

        const listResponse = await client.api["api-keys"].$get();

        expect(listResponse.status).toBe(200);

        const apiKeys = await listResponse.json();
        expect(Array.isArray(apiKeys)).toBe(true);
        expect(apiKeys).toHaveLength(1);
        expect(apiKeys[0]).toMatchObject({
            id: apiKeyId,
            name: "Test Integration Key",
        });

        expect(apiKeys[0]).not.toHaveProperty("key");

        const getResponse = await client.api["api-keys"][":id"].$get({
            param: { id: apiKeyId },
        });

        expect(getResponse.status).toBe(200);

        const apiKey = await getResponse.json();
        expect(apiKey).toMatchObject({
            id: apiKeyId,
            name: "Test Integration Key",
            permissions: ["users:create", "users:view"],
        });

        expect(apiKey).not.toHaveProperty("key");

        const nonExistentResponse = await client.api["api-keys"][":id"].$get({
            param: { id: "00000000-0000-0000-0000-000000000000" },
        });

        expect(nonExistentResponse.status).toBe(404);

        const updateResponse = await client.api["api-keys"][":id"].$patch({
            param: { id: apiKeyId },
            json: {
                name: "Updated Integration Key",
                description: "Updated description",
                permissions: ["users:create"],
                metadata: {
                    environment: "production",
                },
            },
        });

        expect(updateResponse.status).toBe(200);

        const updatedKey = await updateResponse.json();
        expect(updatedKey).toMatchObject({
            id: apiKeyId,
            name: "Updated Integration Key",
            description: "Updated description",
            permissions: ["users:create"],
            metadata: {
                environment: "production",
            },
        });

        const regenerateResponse = await client.api["api-keys"][
            ":id"
        ].regenerate.$post({
            param: { id: apiKeyId },
        });

        expect(regenerateResponse.status).toBe(200);

        const regeneratedKey = await regenerateResponse.json();

        expect(regeneratedKey.key).toBeDefined();
        expect(regeneratedKey.key).toMatch(/^leonardo_/);
        expect(regeneratedKey.key).not.toBe(fullKey);

        expect(regeneratedKey).toMatchObject({
            id: apiKeyId,
            name: "Updated Integration Key",
            description: "Updated description",
        });

        const oldKeyValidation = await client.api["api-keys"].validate.$post({
            json: {
                key: fullKey,
            },
        });

        const oldKeyResult = await oldKeyValidation.json();
        expect(oldKeyResult.valid).toBe(false);

        const newKeyValidation = await client.api["api-keys"].validate.$post({
            json: {
                key: regeneratedKey.key,
            },
        });

        const newKeyResult = await newKeyValidation.json();
        expect(newKeyResult.valid).toBe(true);
        expect(newKeyResult.apiKey?.id).toBe(apiKeyId);

        const deleteResponse = await client.api["api-keys"][":id"].$delete({
            param: { id: apiKeyId },
        });

        expect(deleteResponse.status).toBe(200);

        const deleteResult = await deleteResponse.json();
        expect(deleteResult.message).toBe("API key deleted successfully");

        const deletedKeyValidation = await client.api[
            "api-keys"
        ].validate.$post({
            json: {
                key: regeneratedKey.key,
            },
        });

        const deletedKeyResult = await deletedKeyValidation.json();
        expect(deletedKeyResult.valid).toBe(false);

        const finalListResponse = await client.api["api-keys"].$get();
        const finalList = await finalListResponse.json();
        expect(finalList).toHaveLength(0);

        const deletedGetResponse = await client.api["api-keys"][":id"].$get({
            param: { id: apiKeyId },
        });

        expect(deletedGetResponse.status).toBe(404);

        const unauthorizedUser = await ctx.utils.createTestUser();
        const unauthorizedClient =
            await ctx.utils.clientForUser(unauthorizedUser);

        const unauthorizedCreateResponse = await unauthorizedClient.api[
            "api-keys"
        ].$post({
            json: {
                name: "Unauthorized Key",
                description: "Should fail",
                permissions: ["users:create"],
            },
        });

        expect(unauthorizedCreateResponse.status).toBe(403);

        const unauthenticatedClient = ctx.utils.client();

        const unauthenticatedResponse =
            await unauthenticatedClient.api["api-keys"].$get();

        expect(unauthenticatedResponse.status).toBe(401);

        const invalidPermissionsResponse = await client.api["api-keys"].$post({
            json: {
                name: "Invalid Permissions Key",
                description: "Should fail",
                permissions: ["nonexistent:action"],
            },
        });

        expect(invalidPermissionsResponse.status).toBe(422);
    },
    600_000,
);
