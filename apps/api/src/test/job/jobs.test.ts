import { schema } from "@leonardo/db";
import { describe, expect } from "vitest";
import { startOfTodayInOslo } from "~/lib/oslo-day";
import { integrationTest } from "~/test/config/integration";

describe("Job Postings System", () => {
    integrationTest(
        "Filters jobs before pagination and matches any selected year",
        async ({ ctx }) => {
            const user = await ctx.utils.createTestUser();
            const client = await ctx.utils.clientForUser(user);
            const deadline = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
            await ctx.db.insert(schema.jobPost).values([
                {
                    title: "First",
                    company: "Acme",
                    location: "Oslo",
                    deadline,
                    jobType: "summer_job",
                    classStart: "first",
                    classEnd: "first",
                },
                {
                    title: "Middle",
                    company: "Acme",
                    location: "Oslo",
                    deadline,
                    jobType: "summer_job",
                    classStart: "third",
                    classEnd: "third",
                },
                {
                    title: "Fifth",
                    company: "Acme",
                    location: "Oslo",
                    deadline,
                    jobType: "part_time",
                    classStart: "fifth",
                    classEnd: "fifth",
                },
                {
                    title: "Broad",
                    company: "Other",
                    location: "Oslo",
                    deadline,
                    jobType: "full_time",
                    classStart: "first",
                    classEnd: "alumni",
                },
                {
                    title: "Expired",
                    company: "Acme",
                    location: "Oslo",
                    deadline: new Date(0),
                    jobType: "summer_job",
                    classStart: "first",
                    classEnd: "fifth",
                },
            ]);

            for (const years of ["first,fifth", ["first", "fifth"]]) {
                const response = await client.api.jobs.$get({
                    query: { years },
                });
                expect(response.status).toBe(200);
                const result = await response.json();
                expect(result.totalCount).toBe(3);
                expect(result.items.map((job) => job.title).sort()).toEqual([
                    "Broad",
                    "Fifth",
                    "First",
                ]);
            }

            const combined = await client.api.jobs.$get({
                query: {
                    years: "first,fifth",
                    search: "acme",
                    jobType: "summer_job",
                    pageSize: "1",
                },
            });
            const result = await combined.json();
            expect(result.totalCount).toBe(1);
            expect(result.items.map((job) => job.title)).toEqual(["First"]);
            expect(result.nextPage).toBeNull();

            const legacy = await client.api.jobs.$get({
                query: { year: "third" },
            });
            expect(
                (await legacy.json()).items.map((job) => job.title).sort(),
            ).toEqual(["Broad", "Middle"]);
            const cleared = await client.api.jobs.$get({
                query: { years: "" },
            });
            expect((await cleared.json()).totalCount).toBe(4);
            const invalid = await client.api.jobs.$get({
                query: { years: "first,invalid" },
            });
            expect(invalid.status).toBe(400);
        },
    );

    integrationTest(
        "Complete job lifecycle: create, list with filters, get, update, delete",
        async ({ ctx }) => {
            const admin = await ctx.utils.createTestUser();
            const recruiter = await ctx.utils.createTestUser();
            const poster = await ctx.utils.createTestUser();
            const regularUser = await ctx.utils.createTestUser();

            await ctx.utils.giveUserPermissions(admin, ["jobs:manage"]);
            await ctx.utils.giveUserPermissions(recruiter, [
                "jobs:create",
                "jobs:update",
            ]);
            await ctx.utils.giveUserPermissions(poster, ["jobs:create"]);

            const adminClient = await ctx.utils.clientForUser(admin);
            const recruiterClient = await ctx.utils.clientForUser(recruiter);
            const posterClient = await ctx.utils.clientForUser(poster);
            const userClient = await ctx.utils.clientForUser(regularUser);

            const activeJobResponse = await posterClient.api.jobs.$post({
                json: {
                    title: "Senior Developer Position",
                    ingress: "We are looking for an experienced developer",
                    body: "Join our team and work on exciting projects...",
                    company: "Tech Corp",
                    location: "Oslo, Norway",
                    deadline: new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    isContinuouslyHiring: false,
                    jobType: "full_time",
                    email: "hr@techcorp.com",
                    link: "https://techcorp.com/careers",
                    classStart: "third",
                    classEnd: "fifth",
                    imageUrl: "https://techcorp.com/logo.png",
                    imageAlt: "Tech Corp Logo",
                },
            });

            expect(activeJobResponse.status).toBe(201);
            const activeJob = await activeJobResponse.json();
            expect(activeJob.title).toBe("Senior Developer Position");
            expect(activeJob.jobType).toBe("full_time");
            expect(activeJob.createdById).toBe(poster.id);

            const unauthorizedCreateResponse = await userClient.api.jobs.$post({
                json: {
                    title: "Unauthorized Job",
                    ingress: "Should fail",
                    body: "This should not be created",
                    company: "Fail Corp",
                    location: "Oslo",
                    deadline: new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    jobType: "other",
                },
            });

            expect(unauthorizedCreateResponse.status).toBe(403);

            const expiredJobResponse = await recruiterClient.api.jobs.$post({
                json: {
                    title: "Expired Summer Job",
                    ingress: "Summer internship",
                    body: "Great opportunity for students",
                    company: "Summer Corp",
                    location: "Bergen",
                    deadline: new Date(
                        Date.now() - 10 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    jobType: "summer_job",
                    classStart: "first",
                    classEnd: "second",
                },
            });

            expect(expiredJobResponse.status).toBe(201);
            const expiredJob = await expiredJobResponse.json();

            const continuousJobResponse = await recruiterClient.api.jobs.$post({
                json: {
                    title: "Part-time Developer",
                    ingress: "Flexible hours",
                    body: "Join us on a part-time basis",
                    company: "Flexible Corp",
                    location: "Remote",
                    deadline: new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    isContinuouslyHiring: true,
                    jobType: "part_time",
                    classStart: "first",
                    classEnd: "alumni",
                },
            });

            expect(continuousJobResponse.status).toBe(201);

            const invalidClassRangeResponse =
                await recruiterClient.api.jobs.$post({
                    json: {
                        title: "Invalid Class Range Job",
                        ingress: "This should fail",
                        body: "Invalid validation",
                        company: "Fail Corp",
                        location: "Oslo",
                        deadline: new Date(
                            Date.now() + 30 * 24 * 60 * 60 * 1000,
                        ).toISOString(),
                        jobType: "other",
                        classStart: "fifth",
                        classEnd: "first",
                    },
                });

            expect(invalidClassRangeResponse.status).toBe(400);

            const listResponse = await userClient.api.jobs.$get({ query: {} });
            expect(listResponse.status).toBe(200);
            const jobsList = await listResponse.json();

            expect(jobsList.items.length).toBe(2);
            expect(
                jobsList.items.find((j) => j.id === expiredJob.id),
            ).toBeUndefined();

            const listWithExpiredResponse = await userClient.api.jobs.$get({
                query: { expired: "true" },
            });

            const allJobs = await listWithExpiredResponse.json();
            expect(allJobs.items.length).toBe(3);
            expect(
                allJobs.items.find((j) => j.id === expiredJob.id),
            ).toBeDefined();

            const activeJobInList = allJobs.items.find(
                (j) => j.id === activeJob.id,
            );
            expect(activeJobInList?.expired).toBe(false);

            const expiredJobInList = allJobs.items.find(
                (j) => j.id === expiredJob.id,
            );
            expect(expiredJobInList?.expired).toBe(true);

            const listWithoutExpiredResponse = await userClient.api.jobs.$get({
                query: { expired: "false" },
            });

            expect(listWithoutExpiredResponse.status).toBe(200);
            const withoutExpired = await listWithoutExpiredResponse.json();
            expect(withoutExpired.items.length).toBe(2);
            expect(
                withoutExpired.items.find((j) => j.id === expiredJob.id),
            ).toBeUndefined();

            const searchByTitleResponse = await userClient.api.jobs.$get({
                query: { search: "Developer" },
            });

            const searchTitleResults = await searchByTitleResponse.json();
            expect(searchTitleResults.items.length).toBe(2);
            expect(
                searchTitleResults.items.every((j) =>
                    j.title.includes("Developer"),
                ),
            ).toBe(true);

            const searchByCompanyResponse = await userClient.api.jobs.$get({
                query: { search: "Tech Corp" },
            });

            const searchCompanyResults = await searchByCompanyResponse.json();
            expect(searchCompanyResults.items.length).toBe(1);
            expect(searchCompanyResults.items[0]?.company).toBe("Tech Corp");

            const getResponse = await userClient.api.jobs[":id"].$get({
                param: { id: activeJob.id },
            });

            expect(getResponse.status).toBe(200);
            const fetchedJob = await getResponse.json();
            expect(fetchedJob.id).toBe(activeJob.id);
            expect(fetchedJob.title).toBe("Senior Developer Position");
            expect(fetchedJob.expired).toBe(false);
            expect(fetchedJob.creator).toBeDefined();
            expect(fetchedJob.creator?.id).toBe(poster.id);
            expect(fetchedJob.creator).not.toHaveProperty("email");

            const notFoundResponse = await userClient.api.jobs[":id"].$get({
                param: { id: "00000000-0000-0000-0000-000000000000" },
            });

            expect(notFoundResponse.status).toBe(404);

            const posterUpdateResponse = await posterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    title: "Updated Senior Developer Position",
                    location: "Oslo / Remote",
                },
            });

            expect(posterUpdateResponse.status).toBe(200);
            const updatedByPoster = await posterUpdateResponse.json();
            expect(updatedByPoster.title).toBe(
                "Updated Senior Developer Position",
            );
            expect(updatedByPoster.location).toBe("Oslo / Remote");

            const recruiterUpdateResponse = await recruiterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    ingress: "Updated by recruiter",
                },
            });

            expect(recruiterUpdateResponse.status).toBe(200);
            const updatedByRecruiter = await recruiterUpdateResponse.json();
            expect(updatedByRecruiter.ingress).toBe("Updated by recruiter");

            const unauthorizedUpdateResponse = await userClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    title: "Should fail",
                },
            });

            expect(unauthorizedUpdateResponse.status).toBe(403);

            const validClassUpdateResponse = await posterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    classStart: "first",
                    classEnd: "alumni",
                },
            });

            expect(validClassUpdateResponse.status).toBe(200);

            const invalidClassUpdateResponse = await posterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    classStart: "fifth",
                    classEnd: "second",
                },
            });

            expect(invalidClassUpdateResponse.status).toBe(400);

            const updateClassStartResponse = await posterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    classStart: "second",
                },
            });

            expect(updateClassStartResponse.status).toBe(200);

            const invalidClassStartResponse = await recruiterClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: expiredJob.id },
                json: {
                    classStart: "fifth",
                },
            });

            expect(invalidClassStartResponse.status).toBe(400);

            await ctx.db.insert(schema.userPermission).values({
                userId: regularUser.id,
                permission: "jobs:update",
                scope: `job-${expiredJob.id}`,
            });

            const scopedUpdateResponse = await userClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: expiredJob.id },
                json: {
                    title: "Updated via scoped permission",
                },
            });

            expect(scopedUpdateResponse.status).toBe(200);

            const scopedUpdateFailResponse = await userClient.api.jobs[
                ":id"
            ].$patch({
                param: { id: activeJob.id },
                json: {
                    title: "Should still fail",
                },
            });

            expect(scopedUpdateFailResponse.status).toBe(403);

            const unauthorizedDeleteResponse = await userClient.api.jobs[
                ":id"
            ].$delete({
                param: { id: expiredJob.id },
            });

            expect(unauthorizedDeleteResponse.status).toBe(403);

            const posterDeleteResponse = await posterClient.api.jobs[
                ":id"
            ].$delete({
                param: { id: activeJob.id },
            });

            expect(posterDeleteResponse.status).toBe(200);

            const deletedCheckResponse = await userClient.api.jobs[":id"].$get({
                param: { id: activeJob.id },
            });

            expect(deletedCheckResponse.status).toBe(404);

            const adminDeleteResponse = await adminClient.api.jobs[
                ":id"
            ].$delete({
                param: { id: expiredJob.id },
            });

            expect(adminDeleteResponse.status).toBe(200);

            const jobForScopedDelete = await recruiterClient.api.jobs.$post({
                json: {
                    title: "Test Scoped Delete",
                    ingress: "For testing",
                    body: "Will be deleted via scoped permission",
                    company: "Test Corp",
                    location: "Oslo",
                    deadline: new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    jobType: "other",
                },
            });

            const scopedJobData = await jobForScopedDelete.json();

            await ctx.db.insert(schema.userPermission).values({
                userId: regularUser.id,
                permission: "jobs:delete",
                scope: `job-${scopedJobData.id}`,
            });

            const scopedDeleteResponse = await userClient.api.jobs[
                ":id"
            ].$delete({
                param: { id: scopedJobData.id },
            });

            expect(scopedDeleteResponse.status).toBe(200);

            const minimalJobResponse = await posterClient.api.jobs.$post({
                json: {
                    title: "Minimal Job",
                    company: "Min Corp",
                    location: "Oslo",
                    deadline: new Date(
                        Date.now() + 30 * 24 * 60 * 60 * 1000,
                    ).toISOString(),
                    jobType: "other",
                },
            });

            expect(minimalJobResponse.status).toBe(201);
            const minimalJob = await minimalJobResponse.json();
            expect(minimalJob.ingress).toBe("");
            expect(minimalJob.body).toBe("");
            expect(minimalJob.classStart).toBe("first");
            expect(minimalJob.classEnd).toBe("fifth");

            const finalListResponse = await userClient.api.jobs.$get({
                query: { expired: "true" },
            });

            const finalList = await finalListResponse.json();
            expect(finalList.items.length).toBeGreaterThan(0);
            expect(finalList.items[0]?.id).toBe(minimalJob.id);
        },
        120_000,
    );

    integrationTest(
        "expiry follows the Norwegian day, not the server's",
        async ({ ctx }) => {
            const poster = await ctx.utils.createTestUser();
            await ctx.utils.giveUserPermissions(poster, ["jobs:create"]);
            const posterClient = await ctx.utils.clientForUser(poster);
            const readerClient = await ctx.utils.clientForUser(
                await ctx.utils.createTestUser(),
            );

            const osloMidnight = startOfTodayInOslo().getTime();
            const create = async (title: string, deadline: Date) => {
                const response = await posterClient.api.jobs.$post({
                    json: {
                        title,
                        company: "Frist AS",
                        location: "Trondheim",
                        deadline: deadline.toISOString(),
                        jobType: "full_time",
                    },
                });
                expect(response.status).toBe(201);
                return await response.json();
            };

            const today = await create(
                "Frist tidligere i dag",
                new Date(osloMidnight + 60_000),
            );
            const yesterday = await create(
                "Frist i gaar kveld",
                new Date(osloMidnight - 60_000),
            );

            const listed = await (
                await readerClient.api.jobs.$get({ query: {} })
            ).json();
            const ids = listed.items.map((job) => job.id);
            expect(ids).toContain(today.id);
            expect(ids).not.toContain(yesterday.id);

            const all = await (
                await readerClient.api.jobs.$get({ query: { expired: "true" } })
            ).json();
            const allIds = all.items.map((job) => job.id);
            expect(allIds).toContain(today.id);
            expect(allIds).toContain(yesterday.id);
        },
        120_000,
    );
});
