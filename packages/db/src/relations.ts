import { defineRelations } from "drizzle-orm";

import * as schema from "./schema";

export const relations = {
    ...defineRelations(schema, (r) => ({
        user: {
            sessions: r.many.session({
                from: r.user.id,
                to: r.session.userId,
            }),
            accounts: r.many.account({
                from: r.user.id,
                to: r.account.userId,
            }),
            oauthClients: r.many.oauthClient({
                from: r.user.id,
                to: r.oauthClient.userId,
            }),
            oauthRefreshTokens: r.many.oauthRefreshToken({
                from: r.user.id,
                to: r.oauthRefreshToken.userId,
            }),
            oauthAccessTokens: r.many.oauthAccessToken({
                from: r.user.id,
                to: r.oauthAccessToken.userId,
            }),
            oauthConsents: r.many.oauthConsent({
                from: r.user.id,
                to: r.oauthConsent.userId,
            }),
            settings: r.one.userSettings({
                from: r.user.id,
                to: r.userSettings.userId,
            }),
            studyProgramMemberships: r.many.studyProgramMembership({
                from: r.user.id,
                to: r.studyProgramMembership.userId,
            }),
        },
        session: {
            user: r.one.user({
                from: r.session.userId,
                to: r.user.id,
                optional: false,
            }),
            oauthRefreshTokens: r.many.oauthRefreshToken({
                from: r.session.id,
                to: r.oauthRefreshToken.sessionId,
            }),
            oauthAccessTokens: r.many.oauthAccessToken({
                from: r.session.id,
                to: r.oauthAccessToken.sessionId,
            }),
        },
        account: {
            user: r.one.user({
                from: r.account.userId,
                to: r.user.id,
                optional: false,
            }),
        },
        oauthClient: {
            user: r.one.user({
                from: r.oauthClient.userId,
                to: r.user.id,
            }),
            oauthRefreshTokens: r.many.oauthRefreshToken({
                from: r.oauthClient.clientId,
                to: r.oauthRefreshToken.clientId,
            }),
            oauthAccessTokens: r.many.oauthAccessToken({
                from: r.oauthClient.clientId,
                to: r.oauthAccessToken.clientId,
            }),
            oauthConsents: r.many.oauthConsent({
                from: r.oauthClient.clientId,
                to: r.oauthConsent.clientId,
            }),
            oauthClientResources: r.many.oauthClientResource({
                from: r.oauthClient.clientId,
                to: r.oauthClientResource.clientId,
            }),
        },
        oauthResource: {
            oauthClientResources: r.many.oauthClientResource({
                from: r.oauthResource.identifier,
                to: r.oauthClientResource.resourceId,
            }),
        },
        oauthClientResource: {
            oauthClient: r.one.oauthClient({
                from: r.oauthClientResource.clientId,
                to: r.oauthClient.clientId,
                optional: false,
            }),
            oauthResource: r.one.oauthResource({
                from: r.oauthClientResource.resourceId,
                to: r.oauthResource.identifier,
                optional: false,
            }),
        },
        oauthRefreshToken: {
            oauthClient: r.one.oauthClient({
                from: r.oauthRefreshToken.clientId,
                to: r.oauthClient.clientId,
                optional: false,
            }),
            session: r.one.session({
                from: r.oauthRefreshToken.sessionId,
                to: r.session.id,
            }),
            user: r.one.user({
                from: r.oauthRefreshToken.userId,
                to: r.user.id,
                optional: false,
            }),
            oauthAccessTokens: r.many.oauthAccessToken({
                from: r.oauthRefreshToken.id,
                to: r.oauthAccessToken.refreshId,
            }),
        },
        oauthAccessToken: {
            oauthClient: r.one.oauthClient({
                from: r.oauthAccessToken.clientId,
                to: r.oauthClient.clientId,
                optional: false,
            }),
            session: r.one.session({
                from: r.oauthAccessToken.sessionId,
                to: r.session.id,
            }),
            user: r.one.user({
                from: r.oauthAccessToken.userId,
                to: r.user.id,
            }),
            oauthRefreshToken: r.one.oauthRefreshToken({
                from: r.oauthAccessToken.refreshId,
                to: r.oauthRefreshToken.id,
            }),
        },
        oauthConsent: {
            oauthClient: r.one.oauthClient({
                from: r.oauthConsent.clientId,
                to: r.oauthClient.clientId,
                optional: false,
            }),
            user: r.one.user({
                from: r.oauthConsent.userId,
                to: r.user.id,
            }),
        },
    })),
    ...schema.apiKeyRelations,
    ...schema.applicationRelations,
    ...schema.assetRelations,
    ...schema.bannerRelations,
    ...schema.eventRelations,
    ...schema.feedbackRelations,
    ...schema.formRelations,
    ...schema.galleryRelations,
    ...schema.jobRelations,
    ...schema.newsRelations,
    ...schema.orgRelations,
    ...schema.overheardRelations,
    ...schema.userSettingsRelations,
};
