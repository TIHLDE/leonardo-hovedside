import { schema } from "@leonardo/db";
import { EmptyFilter, and, eq, gte, ilike, lte, or } from "drizzle-orm";
import { validator } from "hono-openapi";
import type z from "zod";
import { describeRoute } from "~/lib/openapi";
import { startOfTodayInOslo } from "~/lib/oslo-day";
import { route } from "~/lib/route";
import {
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "../../middleware/pagination";
import {
    jobListFilterSchema,
    type jobListItemSchema,
    jobListResponseSchema,
} from "./schema";

type JobPostTable = typeof schema.jobPost;

export const listRoute = route().get(
    "/",
    describeRoute({
        tags: ["jobs"],
        summary: "List job postings",
        operationId: "listJobs",
        description:
            "Get a paginated list of job postings. Supports search, job type, single or multiple years of study, and expired filtering. Public endpoint.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: jobListResponseSchema,
            description: "OK",
        })
        .build(),
    validator("query", jobListFilterSchema),
    async (c) => {
        const { db } = c.get("ctx");
        const { page, pageSize, search, expired, jobType, year, years } =
            c.req.valid("query");

        const showExpired = expired === true;

        const startOfToday = startOfTodayInOslo();

        const conditions = (jobPost: JobPostTable) =>
            and(
                ...[
                    !showExpired
                        ? gte(jobPost.deadline, startOfToday)
                        : undefined,
                    search
                        ? or(
                              ilike(jobPost.title, `%${search}%`),
                              ilike(jobPost.company, `%${search}%`),
                          )
                        : undefined,
                    jobType ? eq(jobPost.jobType, jobType) : undefined,
                    years?.length
                        ? or(
                              ...years.map((selectedYear) =>
                                  and(
                                      lte(jobPost.classStart, selectedYear),
                                      gte(jobPost.classEnd, selectedYear),
                                  ),
                              ),
                          )
                        : undefined,
                    year
                        ? and(
                              lte(jobPost.classStart, year),
                              gte(jobPost.classEnd, year),
                          )
                        : undefined,
                ].filter(Boolean),
            );

        const jobCount = await db.$count(
            schema.jobPost,
            conditions(schema.jobPost),
        );

        const pageOffset = getPageOffset(page, pageSize);
        const totalPages = getTotalPages(jobCount, pageSize);

        const jobs = await db.query.jobPost.findMany({
            where: { RAW: (jobPost) => conditions(jobPost) ?? EmptyFilter },
            orderBy: { createdAt: "desc" },
            limit: pageSize,
            offset: pageOffset,
        });

        const now = new Date();
        const items = jobs.map((job) => ({
            id: job.id,
            title: job.title,
            ingress: job.ingress,
            body: job.body,
            company: job.company,
            location: job.location,
            deadline: job.deadline?.toISOString() ?? null,
            isContinuouslyHiring: job.isContinuouslyHiring,
            jobType: job.jobType,
            email: job.email ?? null,
            link: job.link ?? null,
            classStart: job.classStart,
            classEnd: job.classEnd,
            imageUrl: job.imageUrl ?? null,
            imageAlt: job.imageAlt ?? null,
            createdById: job.createdById ?? null,
            expired: job.deadline ? job.deadline < now : false,
            createdAt: job.createdAt.toISOString(),
            updatedAt: job.updatedAt.toISOString(),
        })) satisfies z.infer<typeof jobListItemSchema>[];

        return c.json({
            totalCount: jobCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            items,
        } satisfies z.infer<typeof jobListResponseSchema>);
    },
);
