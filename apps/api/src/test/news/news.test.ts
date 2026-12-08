import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { integrationTest } from "~/test/config/integration";

describe("News System", () => {
    integrationTest(
        "Complete news lifecycle: create, list, get, update, delete, reactions",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            const editor = await ctx.utils.createTestUser();
            const creator = await ctx.utils.createTestUser();
            const regularUser = await ctx.utils.createTestUser();

            await ctx.utils.giveUserPermissions(admin, ["news:manage"]);
            await ctx.utils.giveUserPermissions(editor, [
                "news:create",
                "news:update",
            ]);
            await ctx.utils.giveUserPermissions(creator, ["news:create"]);

            const adminClient = await ctx.utils.clientForUser(admin);
            const editorClient = await ctx.utils.clientForUser(editor);
            const creatorClient = await ctx.utils.clientForUser(creator);
            const userClient = await ctx.utils.clientForUser(regularUser);

            const createResponse = await creatorClient.api.news.$post({
                json: {
                    title: "Breaking News",
                    header: "Important announcement for students",
                    body: "This is a detailed news article about upcoming events.",
                    emojisAllowed: true,
                },
            });

            expect(createResponse.status).toBe(201);
            const newsArticle = await createResponse.json();
            expect(newsArticle.title).toBe("Breaking News");
            expect(newsArticle.createdById).toBe(creator.id);

            const unauthorizedCreateResponse = await userClient.api.news.$post({
                json: {
                    title: "Unauthorized News",
                    header: "Should fail",
                    body: "This should not be created",
                    emojisAllowed: false,
                },
            });

            expect(unauthorizedCreateResponse.status).toBe(403);

            const newsWithImageResponse = await editorClient.api.news.$post({
                json: {
                    title: "News with Image",
                    header: "Visual content",
                    body: "Article with accompanying image",
                    imageUrl: "https://example.com/image.jpg",
                    imageAlt: "Example image",
                    emojisAllowed: false,
                },
            });

            expect(newsWithImageResponse.status).toBe(201);
            const newsWithImage = await newsWithImageResponse.json();
            expect(newsWithImage.imageUrl).toBe(
                "https://example.com/image.jpg",
            );

            const listResponse = await userClient.api.news.$get({ query: {} });
            expect(listResponse.status).toBe(200);
            const newsList = await listResponse.json();
            expect(newsList.items.length).toBeGreaterThanOrEqual(2);

            expect(newsList.items[0]?.title).toBe("News with Image");
            expect(newsList.items[1]?.title).toBe("Breaking News");

            const getResponse = await userClient.api.news[":id"].$get({
                param: { id: newsArticle.id },
            });

            expect(getResponse.status).toBe(200);
            const fetchedNews = await getResponse.json();
            expect(fetchedNews.id).toBe(newsArticle.id);
            expect(fetchedNews.title).toBe("Breaking News");
            expect(fetchedNews.creator).toBeDefined();
            expect(fetchedNews.creator?.id).toBe(creator.id);
            expect(fetchedNews.creator).not.toHaveProperty("email");

            const notFoundResponse = await userClient.api.news[":id"].$get({
                param: { id: "00000000-0000-0000-0000-000000000000" },
            });

            expect(notFoundResponse.status).toBe(404);

            const legacyIdResponse = await userClient.api.news[":id"].$get({
                param: { id: "302" },
            });

            expect(legacyIdResponse.status).toBe(404);

            const creatorUpdateResponse = await creatorClient.api.news[
                ":id"
            ].$patch({
                param: { id: newsArticle.id },
                json: {
                    title: "Updated Breaking News",
                    body: "Updated content",
                },
            });

            expect(creatorUpdateResponse.status).toBe(200);
            const updatedByCreator = await creatorUpdateResponse.json();
            expect(updatedByCreator.title).toBe("Updated Breaking News");
            expect(updatedByCreator.body).toBe("Updated content");

            const editorUpdateResponse = await editorClient.api.news[
                ":id"
            ].$patch({
                param: { id: newsArticle.id },
                json: {
                    header: "Updated by editor",
                },
            });

            expect(editorUpdateResponse.status).toBe(200);
            const updatedByEditor = await editorUpdateResponse.json();
            expect(updatedByEditor.header).toBe("Updated by editor");

            const unauthorizedUpdateResponse = await userClient.api.news[
                ":id"
            ].$patch({
                param: { id: newsArticle.id },
                json: {
                    title: "Should fail",
                },
            });

            expect(unauthorizedUpdateResponse.status).toBe(403);

            await ctx.db.insert(schema.userPermission).values({
                userId: regularUser.id,
                permission: "news:update",
                scope: `news-${newsWithImage.id}`,
            });

            const scopedUpdateResponse = await userClient.api.news[
                ":id"
            ].$patch({
                param: { id: newsWithImage.id },
                json: {
                    title: "Updated via scoped permission",
                },
            });

            expect(scopedUpdateResponse.status).toBe(200);

            const scopedUpdateFailResponse = await userClient.api.news[
                ":id"
            ].$patch({
                param: { id: newsArticle.id },
                json: {
                    title: "Should still fail",
                },
            });

            expect(scopedUpdateFailResponse.status).toBe(403);

            const reactionResponse = await userClient.api.news[
                ":id"
            ].reactions.$post({
                param: { id: newsArticle.id },
                json: {
                    emoji: "👍",
                },
            });

            expect(reactionResponse.status).toBe(201);
            const reaction = await reactionResponse.json();
            expect(reaction.emoji).toBe("👍");
            expect(reaction.userId).toBe(regularUser.id);

            const updateReactionResponse = await userClient.api.news[
                ":id"
            ].reactions.$post({
                param: { id: newsArticle.id },
                json: {
                    emoji: "❤️",
                },
            });

            expect(updateReactionResponse.status).toBe(200);
            const updatedReaction = await updateReactionResponse.json();
            expect(updatedReaction.emoji).toBe("❤️");

            const reactionDisabledResponse = await userClient.api.news[
                ":id"
            ].reactions.$post({
                param: { id: newsWithImage.id },
                json: {
                    emoji: "😂",
                },
            });

            expect(reactionDisabledResponse.status).toBe(403);

            const newsWithReactionsResponse = await userClient.api.news[
                ":id"
            ].$get({
                param: { id: newsArticle.id },
            });

            const newsWithReactions = await newsWithReactionsResponse.json();
            expect(newsWithReactions.reactions).toBeDefined();
            expect(newsWithReactions.reactions.length).toBe(1);
            expect(newsWithReactions.reactions[0]?.emoji).toBe("❤️");

            const deleteReactionResponse = await userClient.api.news[
                ":id"
            ].reactions.$delete({
                param: { id: newsArticle.id },
            });

            expect(deleteReactionResponse.status).toBe(200);

            const deleteAgainResponse = await userClient.api.news[
                ":id"
            ].reactions.$delete({
                param: { id: newsArticle.id },
            });

            expect(deleteAgainResponse.status).toBe(404);

            const unauthorizedDeleteResponse = await userClient.api.news[
                ":id"
            ].$delete({
                param: { id: newsWithImage.id },
            });

            expect(unauthorizedDeleteResponse.status).toBe(403);

            const creatorDeleteResponse = await creatorClient.api.news[
                ":id"
            ].$delete({
                param: { id: newsArticle.id },
            });

            expect(creatorDeleteResponse.status).toBe(200);

            const deletedCheckResponse = await userClient.api.news[":id"].$get({
                param: { id: newsArticle.id },
            });

            expect(deletedCheckResponse.status).toBe(404);

            const adminDeleteResponse = await adminClient.api.news[
                ":id"
            ].$delete({
                param: { id: newsWithImage.id },
            });

            expect(adminDeleteResponse.status).toBe(200);

            const newsForScopedDelete = await editorClient.api.news.$post({
                json: {
                    title: "Test Scoped Delete",
                    header: "For testing",
                    body: "Will be deleted via scoped permission",
                    emojisAllowed: false,
                },
            });

            const scopedNewsData = await newsForScopedDelete.json();

            await ctx.db.insert(schema.userPermission).values({
                userId: regularUser.id,
                permission: "news:delete",
                scope: `news-${scopedNewsData.id}`,
            });

            const scopedDeleteResponse = await userClient.api.news[
                ":id"
            ].$delete({
                param: { id: scopedNewsData.id },
            });

            expect(scopedDeleteResponse.status).toBe(200);
        },
        120_000,
    );

    integrationTest(
        "Archiving takes an article off the public pages but keeps it for the admin panel",
        async ({ ctx }) => {
            const editor = await ctx.utils.createTestUser();
            const regularUser = await ctx.utils.createTestUser();

            await ctx.utils.giveUserPermissions(editor, [
                "news:create",
                "news:update",
            ]);

            const editorClient = await ctx.utils.clientForUser(editor);
            const userClient = await ctx.utils.clientForUser(regularUser);
            const anonClient = ctx.utils.client();

            const created = await editorClient.api.news
                .$post({
                    json: {
                        title: "Old announcement",
                        header: "No longer relevant",
                        body: "Something that happened last year.",
                        emojisAllowed: true,
                    },
                })
                .then((r) => r.json());

            expect(created.archivedAt).toBeNull();

            const archiveResponse = await editorClient.api.news[":id"].$patch({
                param: { id: created.id },
                json: { archived: true },
            });

            expect(archiveResponse.status).toBe(200);
            const archived = await archiveResponse.json();
            expect(archived.archivedAt).not.toBeNull();

            const publicList = await anonClient.api.news
                .$get({ query: {} })
                .then((r) => r.json());
            expect(publicList.items.some((n) => n.id === created.id)).toBe(
                false,
            );

            const publicGet = await anonClient.api.news[":id"].$get({
                param: { id: created.id },
            });
            expect(publicGet.status).toBe(404);

            const memberGet = await userClient.api.news[":id"].$get({
                param: { id: created.id },
            });
            expect(memberGet.status).toBe(404);

            const editorGet = await editorClient.api.news[":id"].$get({
                param: { id: created.id },
            });
            expect(editorGet.status).toBe(200);

            const reactionResponse = await userClient.api.news[":id"][
                "reactions"
            ].$post({
                param: { id: created.id },
                json: { emoji: "👍" },
            });
            expect(reactionResponse.status).toBe(404);

            const archivedAgain = await editorClient.api.news[":id"]
                .$patch({
                    param: { id: created.id },
                    json: { archived: true },
                })
                .then((r) => r.json());
            expect(archivedAgain.archivedAt).toBe(archived.archivedAt);

            const adminList = await editorClient.api.news
                .$get({ query: { archived: "include" } })
                .then((r) => r.json());
            expect(adminList.items.some((n) => n.id === created.id)).toBe(true);

            const onlyArchived = await editorClient.api.news
                .$get({ query: { archived: "only" } })
                .then((r) => r.json());
            expect(onlyArchived.items.every((n) => n.archivedAt !== null)).toBe(
                true,
            );

            const forbiddenList = await userClient.api.news.$get({
                query: { archived: "include" },
            });
            expect(forbiddenList.status).toBe(403);

            const anonList = await anonClient.api.news.$get({
                query: { archived: "only" },
            });
            expect(anonList.status).toBe(403);

            const restored = await editorClient.api.news[":id"]
                .$patch({
                    param: { id: created.id },
                    json: { archived: false },
                })
                .then((r) => r.json());
            expect(restored.archivedAt).toBeNull();

            const listAfterRestore = await anonClient.api.news
                .$get({ query: {} })
                .then((r) => r.json());
            expect(
                listAfterRestore.items.some((n) => n.id === created.id),
            ).toBe(true);

            const editedWhileLive = await editorClient.api.news[":id"]
                .$patch({
                    param: { id: created.id },
                    json: { title: "Old announcement, revised" },
                })
                .then((r) => r.json());
            expect(editedWhileLive.archivedAt).toBeNull();
        },
        120_000,
    );
});
