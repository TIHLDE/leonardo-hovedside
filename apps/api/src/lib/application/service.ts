import { randomUUID } from "node:crypto";
import { schema } from "@leonardo/db";
import type { ApplicationType } from "@leonardo/db/schema";
import { EmptyFilter, and, eq, inArray, or } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";
import { getUserStudy } from "~/lib/user/study";
import { renderApplicationPdf } from "./pdf";
import type { ApplicationWithDetails } from "./types";

type ApplicationTable = typeof schema.application;

const applicationWith = {
    expense: { with: { group: { columns: { slug: true, name: true } } } },
    support: { with: { group: { columns: { slug: true, name: true } } } },
    boardCase: true,
    companyContact: true,
    attachments: true,
    submittedBy: { columns: { id: true, name: true } },
    handledBy: { columns: { id: true, name: true } },
} as const;

export async function findApplicationById(
    ctx: AppContext,
    id: string,
): Promise<ApplicationWithDetails | null> {
    const application = await ctx.db.query.application.findFirst({
        where: { id },
        with: applicationWith,
    });

    return (application as ApplicationWithDetails | undefined) ?? null;
}

export async function listApplications(
    ctx: AppContext,
    options: {
        types: ApplicationType[];
        groupSlugsByType?: Partial<Record<ApplicationType, string[] | null>>;
        status?: schema.ApplicationStatus;
        submittedById?: string;
        limit: number;
        offset: number;
    },
): Promise<ApplicationWithDetails[]> {
    if (options.types.length === 0) return [];

    const restricted = options.types.filter(
        (type) => (options.groupSlugsByType?.[type] ?? null) !== null,
    );
    const unrestricted = options.types.filter(
        (type) => !restricted.includes(type),
    );

    const buildFilter = (application: ApplicationTable) => {
        const typeMatchers = [
            ...(unrestricted.length > 0
                ? [inArray(application.type, unrestricted)]
                : []),
            ...restricted.map((type) =>
                and(
                    eq(application.type, type),
                    inArray(
                        application.id,
                        type === "expense"
                            ? ctx.db
                                  .select({
                                      id: schema.applicationExpense
                                          .applicationId,
                                  })
                                  .from(schema.applicationExpense)
                                  .where(
                                      inArray(
                                          schema.applicationExpense.groupSlug,
                                          options.groupSlugsByType?.[type] ??
                                              [],
                                      ),
                                  )
                            : ctx.db
                                  .select({
                                      id: schema.applicationSupport
                                          .applicationId,
                                  })
                                  .from(schema.applicationSupport)
                                  .where(
                                      inArray(
                                          schema.applicationSupport.groupSlug,
                                          options.groupSlugsByType?.[type] ??
                                              [],
                                      ),
                                  ),
                    ),
                ),
            ),
        ];

        const filters = [or(...typeMatchers)];
        if (options.status) {
            filters.push(eq(application.status, options.status));
        }
        if (options.submittedById) {
            filters.push(eq(application.submittedById, options.submittedById));
        }

        return and(...filters);
    };

    const rows = await ctx.db.query.application.findMany({
        where: {
            RAW: (application) => buildFilter(application) ?? EmptyFilter,
        },
        with: applicationWith,
        orderBy: { createdAt: "desc" },
        limit: options.limit,
        offset: options.offset,
    });

    return rows as ApplicationWithDetails[];
}

export async function buildSignature(
    ctx: AppContext,
    userId: string,
): Promise<string> {
    const user = await ctx.db.query.user.findFirst({
        where: { id: userId },
        columns: { username: true, name: true },
    });

    const label = user?.username ?? user?.name ?? userId;

    const { studyProgram, studyStartYear } = await getUserStudy(ctx, userId);

    if (!studyProgram) return label;

    if (studyStartYear === null) return `${label}: ${studyProgram}`;

    return `${label}: ${studyProgram} - ${studyStartYear}`;
}

export async function generateApplicationPdf(
    ctx: AppContext,
    application: ApplicationWithDetails,
): Promise<string> {
    const pdf = await renderApplicationPdf(application, ctx.bucket);

    const key = `applications/${application.id}/${randomUUID()}.pdf`;
    await ctx.bucket.upload(key, pdf, {
        originalFilename: `soknad-${application.id}.pdf`,
        contentType: "application/pdf",
        uploadedById: application.submittedById ?? undefined,
        visibility: "private",
    });
    await ctx.bucket.promoteAsset(key);

    await ctx.db
        .update(schema.application)
        .set({ pdfAssetKey: key })
        .where(eq(schema.application.id, application.id));

    return key;
}

export async function claimAttachments(
    ctx: AppContext,
    assetKeys: string[],
    userId: string,
): Promise<{ ok: true } | { ok: false; invalidKey: string }> {
    for (const key of assetKeys) {
        const asset = await ctx.bucket.getAsset(key);
        if (!asset || asset.uploadedById !== userId) {
            return { ok: false, invalidKey: key };
        }
        if (asset.status !== "staged") {
            return { ok: false, invalidKey: key };
        }
    }

    for (const key of assetKeys) {
        await ctx.bucket.promoteAsset(key);
        await ctx.bucket.setAssetVisibility(key, "private");
    }

    return { ok: true };
}
