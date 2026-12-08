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
        },
        account: {
            user: r.one.user({
                from: r.account.userId,
                to: r.user.id,
                optional: false,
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
