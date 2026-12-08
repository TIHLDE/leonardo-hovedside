import { isFeideCheckCurrent } from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";

export type UserStudy = {
    studyProgram: string | null;
    studyStartYear: number | null;
    verification: StudyVerification;
};

export type StudyVerification = "active" | "inactive" | "stale" | "unverified";

export const STUDY_GROUP_TYPES = ["study", "studyyear"] as const;

export type StudyGroupRow = {
    slug: string;
    name: string;
    type: string;
    isStudyProgramme?: boolean;
    isMaster?: boolean;
    startYear?: number | null;
    feideActive?: boolean | null;
    feideCheckedAt?: Date | null;
};

function enrolmentRank(feideActive: boolean | null | undefined): number {
    if (feideActive === true) return 2;
    if (feideActive === false) return 0;
    return 1;
}

export function deriveStudyFromGroups(
    groups: StudyGroupRow[],
    now: Date = new Date(),
): UserStudy {
    let chosen: StudyGroupRow | null = null;
    let latestCohort: number | null = null;

    for (const group of groups) {
        const type = group.type.toLowerCase();

        if (type === "study") {
            if (chosen === null || outranks(group, chosen)) chosen = group;
            continue;
        }

        if (type !== "studyyear") continue;

        const year = Number.parseInt(group.name, 10);
        if (
            Number.isFinite(year) &&
            (latestCohort === null || year > latestCohort)
        ) {
            latestCohort = year;
        }
    }

    const verification: StudyVerification =
        chosen?.feideActive == null
            ? "unverified"
            : !isFeideCheckCurrent(chosen.feideCheckedAt, now)
              ? "stale"
              : chosen.feideActive
                ? "active"
                : "inactive";

    return {
        studyProgram: chosen?.name ?? null,
        studyStartYear: chosen?.startYear ?? latestCohort,
        verification,
    };
}

function outranks(a: StudyGroupRow, b: StudyGroupRow): boolean {
    if ((a.isStudyProgramme === false) !== (b.isStudyProgramme === false)) {
        return b.isStudyProgramme === false;
    }

    const rankA = enrolmentRank(a.feideActive);
    const rankB = enrolmentRank(b.feideActive);
    if (rankA !== rankB) return rankA > rankB;

    const yearA = a.startYear ?? null;
    const yearB = b.startYear ?? null;
    if (yearA !== yearB) {
        if (yearA === null) return false;
        if (yearB === null) return true;
        return yearA > yearB;
    }

    if (Boolean(a.isMaster) !== Boolean(b.isMaster)) return Boolean(a.isMaster);

    return a.slug.localeCompare(b.slug) < 0;
}

export async function loadStudyGroupRows(
    ctx: AppContext,
    userIds: string[],
): Promise<Map<string, StudyGroupRow[]>> {
    const byUser = new Map<string, StudyGroupRow[]>();
    if (userIds.length === 0) return byUser;

    const rows = await ctx.db
        .select({
            userId: schema.groupMembership.userId,
            slug: schema.group.slug,
            name: schema.group.name,
            type: schema.group.type,
            programmeId: schema.studyProgram.id,
            programmeType: schema.studyProgram.type,
            startYear: schema.studyProgramMembership.startYear,
            feideActive: schema.studyProgramMembership.feideActive,
            feideCheckedAt: schema.studyProgramMembership.feideCheckedAt,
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
        .where(
            and(
                inArray(schema.groupMembership.userId, userIds),
                inArray(sql`lower(${schema.group.type})`, [
                    ...STUDY_GROUP_TYPES,
                ]),
            ),
        );

    for (const row of rows) {
        const entry = byUser.get(row.userId) ?? [];
        entry.push({
            slug: row.slug,
            name: row.name,
            type: row.type,
            isStudyProgramme: row.programmeId !== null,
            isMaster: row.programmeType === "master",
            startYear: row.startYear,
            feideActive: row.feideActive,
            feideCheckedAt: row.feideCheckedAt,
        });
        byUser.set(row.userId, entry);
    }

    return byUser;
}

export async function getUserStudy(
    ctx: AppContext,
    userId: string,
): Promise<UserStudy> {
    const byUser = await loadStudyGroupRows(ctx, [userId]);
    return deriveStudyFromGroups(byUser.get(userId) ?? []);
}

export async function hasActiveStudyProgram(
    ctx: AppContext,
    userId: string,
    programSlug: string | null,
): Promise<boolean> {
    const rows = await ctx.db
        .select({ userId: schema.studyProgramMembership.userId })
        .from(schema.studyProgramMembership)
        .innerJoin(
            schema.studyProgram,
            eq(
                schema.studyProgram.id,
                schema.studyProgramMembership.studyProgramId,
            ),
        )
        .where(
            and(
                eq(schema.studyProgramMembership.userId, userId),
                eq(schema.studyProgramMembership.feideActive, true),
                programSlug === null
                    ? undefined
                    : eq(schema.studyProgram.slug, programSlug),
            ),
        )
        .limit(1);

    return rows.length > 0;
}

export type MemberStudyProgram = {
    id: number;
    slug: string;
    displayName: string;
    isMaster: boolean;
    startYear: number | null;
    feideActive: boolean;
};

export async function listMemberStudyPrograms(
    ctx: AppContext,
    userId: string,
): Promise<MemberStudyProgram[]> {
    const rows = await ctx.db
        .select({
            id: schema.studyProgram.id,
            slug: schema.studyProgram.slug,
            displayName: schema.studyProgram.displayName,
            type: schema.studyProgram.type,
            startYear: schema.studyProgramMembership.startYear,
            feideActive: schema.studyProgramMembership.feideActive,
            groupSlug: schema.groupMembership.groupSlug,
        })
        .from(schema.studyProgram)
        .leftJoin(
            schema.studyProgramMembership,
            and(
                eq(
                    schema.studyProgramMembership.studyProgramId,
                    schema.studyProgram.id,
                ),
                eq(schema.studyProgramMembership.userId, userId),
            ),
        )
        .leftJoin(
            schema.groupMembership,
            and(
                eq(schema.groupMembership.groupSlug, schema.studyProgram.slug),
                eq(schema.groupMembership.userId, userId),
            ),
        );

    return rows
        .filter(
            (row) =>
                row.groupSlug !== null ||
                row.feideActive !== null ||
                row.startYear !== null,
        )
        .map((row) => ({
            id: row.id,
            slug: row.slug,
            displayName: row.displayName,
            isMaster: row.type === "master",
            startYear: row.startYear,
            feideActive: row.feideActive === true,
        }))
        .sort((a, b) => {
            if (a.feideActive !== b.feideActive) return a.feideActive ? -1 : 1;
            if (a.startYear !== b.startYear) {
                if (a.startYear === null) return 1;
                if (b.startYear === null) return -1;
                return b.startYear - a.startYear;
            }
            if (a.isMaster !== b.isMaster) return a.isMaster ? -1 : 1;
            return a.slug.localeCompare(b.slug);
        });
}

export async function getCurrentStudyProgram(
    ctx: AppContext,
    userId: string,
): Promise<MemberStudyProgram | null> {
    const [current] = await listMemberStudyPrograms(ctx, userId);
    return current ?? null;
}
