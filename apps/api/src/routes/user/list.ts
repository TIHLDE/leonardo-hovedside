import { schema } from "@leonardo/db";
import { and, asc, eq, ilike, inArray, isNull, or, sql } from "drizzle-orm";
import { validator } from "hono-openapi";
import type z from "zod";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImage } from "~/lib/user/avatar";
import { requireAccess } from "~/middleware/access";
import { requireAuth } from "~/middleware/auth";
import { computeClassStanding } from "~/lib/event/priority";
import { loadStudyGroupRows } from "~/lib/user/study";
import {
    PaginationSchema,
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "~/middleware/pagination";
import {
    NO_STUDY_FILTER,
    type UserListIssue,
    userListQuerySchema,
    userListResponseSchema,
} from "./schema";

export const listUsersRoute = route().get(
    "/",
    describeRoute({
        tags: ["users"],
        summary: "List users",
        operationId: "listUsers",
        description:
            "Paginated list of every user, with optional name/username search and study filters. Used by the admin user overview. Requires 'users:view'.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: userListResponseSchema,
            description: "Paginated users",
        })
        .forbidden({ description: "Requires users:view" })
        .build(),
    requireAuth,
    requireAccess({ permission: "users:view" }),
    validator("query", PaginationSchema.extend(userListQuerySchema.shape)),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const {
            page,
            pageSize,
            search,
            study,
            studyStartYear,
            approvalStatus,
        } = c.req.valid("query");

        const studyProgram = db
            .selectDistinctOn([schema.groupMembership.userId], {
                userId: schema.groupMembership.userId,
                slug: schema.group.slug,
                name: schema.group.name,
                programmeStartYear: sql<
                    number | null
                >`${schema.studyProgramMembership.startYear}`.as(
                    "programme_start_year",
                ),
                feideActive: sql<
                    boolean | null
                >`${schema.studyProgramMembership.feideActive}`.as(
                    "programme_feide_active",
                ),
            })
            .from(schema.groupMembership)
            .innerJoin(
                schema.group,
                eq(schema.group.slug, schema.groupMembership.groupSlug),
            )
            .leftJoin(
                schema.studyProgram,
                eq(schema.studyProgram.slug, schema.group.slug),
            )
            .leftJoin(
                schema.studyProgramMembership,
                and(
                    eq(
                        schema.studyProgramMembership.userId,
                        schema.groupMembership.userId,
                    ),
                    eq(
                        schema.studyProgramMembership.studyProgramId,
                        schema.studyProgram.id,
                    ),
                ),
            )
            .where(sql`lower(${schema.group.type}) = 'study'`)
            .orderBy(
                schema.groupMembership.userId,
                sql`(${schema.studyProgram.id} is not null) desc`,
                sql`(case when ${schema.studyProgramMembership.feideActive} then 2
                          when ${schema.studyProgramMembership.feideActive} is null then 1
                          else 0 end) desc`,
                sql`${schema.studyProgramMembership.startYear} desc nulls last`,
                sql`(${schema.studyProgram.type} = 'master') desc`,
                schema.studyProgram.slug,
            )
            .as("study_program");

        const cohort = db
            .select({
                userId: schema.groupMembership.userId,
                startYear: sql<
                    number | null
                >`max(case when ${schema.group.name} ~ '^[0-9]{4}$' then ${schema.group.name}::int end)`.as(
                    "start_year",
                ),
            })
            .from(schema.groupMembership)
            .innerJoin(
                schema.group,
                eq(schema.group.slug, schema.groupMembership.groupSlug),
            )
            .where(sql`lower(${schema.group.type}) = 'studyyear'`)
            .groupBy(schema.groupMembership.userId)
            .as("cohort");

        const baselineRole = db
            .select({
                userId: schema.userRole.userId,
                name: sql<string>`max(${schema.role.name})`.as("baseline_role"),
            })
            .from(schema.userRole)
            .innerJoin(schema.role, eq(schema.role.id, schema.userRole.roleId))
            .where(inArray(schema.role.name, ["member", "alumni"]))
            .groupBy(schema.userRole.userId)
            .as("baseline_role");

        const where = and(
            search
                ? or(
                      ilike(schema.user.name, `%${search}%`),
                      ilike(schema.user.username, `%${search}%`),
                  )
                : undefined,
            study === NO_STUDY_FILTER
                ? isNull(studyProgram.slug)
                : study
                  ? eq(studyProgram.slug, study)
                  : undefined,
            studyStartYear === undefined
                ? undefined
                : eq(cohort.startYear, studyStartYear),
            approvalStatus
                ? eq(schema.user.approvalStatus, approvalStatus)
                : undefined,
        );

        const countRows = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(schema.user)
            .leftJoin(studyProgram, eq(studyProgram.userId, schema.user.id))
            .leftJoin(cohort, eq(cohort.userId, schema.user.id))
            .where(where);
        const totalCount = countRows[0]?.count ?? 0;

        const totalPages = getTotalPages(totalCount, pageSize);

        const rows = await db
            .select({
                id: schema.user.id,
                name: schema.user.name,
                username: schema.user.username,
                image: userImage(schema.user),
                banned: schema.user.banned,
                createdAt: schema.user.createdAt,
                studyProgram: studyProgram.name,
                studyStartYear: sql<
                    number | null
                >`coalesce(${studyProgram.programmeStartYear}, ${cohort.startYear})`,
                approvalStatus: schema.user.approvalStatus,
                email: schema.user.email,
                baselineRole: sql<
                    "member" | "alumni" | null
                >`${baselineRole.name}`,
                feideActive: studyProgram.feideActive,
            })
            .from(schema.user)
            .leftJoin(studyProgram, eq(studyProgram.userId, schema.user.id))
            .leftJoin(cohort, eq(cohort.userId, schema.user.id))
            .leftJoin(baselineRole, eq(baselineRole.userId, schema.user.id))
            .orderBy(
                ...(approvalStatus === "pending"
                    ? [asc(schema.user.createdAt), asc(schema.user.id)]
                    : [asc(schema.user.name), asc(schema.user.id)]),
            )
            .limit(pageSize)
            .offset(getPageOffset(page, pageSize))
            .where(where);

        const studyByUser = await loadStudyGroupRows(
            ctx,
            rows.map((row) => row.id),
        );

        return c.json({
            totalCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            items: rows.map(({ banned, feideActive, ...row }) => {
                const standing = computeClassStanding(
                    studyByUser.get(row.id) ?? [],
                );
                return {
                    ...row,
                    classYear: standing.classYear,
                    isAlumni: standing.isAlumni,
                    isActive: banned !== true,
                    issues: findIssues(
                        row.baselineRole,
                        row.approvalStatus,
                        feideActive,
                        standing,
                    ),
                    createdAt: row.createdAt.toISOString(),
                };
            }),
        } satisfies z.infer<typeof userListResponseSchema>);
    },
);

function findIssues(
    baselineRole: "member" | "alumni" | null,
    approvalStatus: "pending" | "approved" | null,
    feideActive: boolean | null,
    standing: ReturnType<typeof computeClassStanding>,
): UserListIssue[] {
    const issues: UserListIssue[] = [];

    if (baselineRole === null && approvalStatus !== "pending") {
        issues.push("no-baseline-role");
    }

    if (feideActive === false && !standing.isAlumni) {
        issues.push("feide-inactive");
    }

    if (baselineRole === "alumni" && standing.classYear !== null) {
        issues.push("alumni-mismatch");
    }

    return issues;
}
