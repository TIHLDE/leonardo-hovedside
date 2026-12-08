import {
    MASTER_CLASS_OFFSET,
    MAX_CLASS_YEAR,
    MIN_CLASS_YEAR,
    computeClassYear,
    isMasterStudySlug,
    programmeLength,
} from "@leonardo/auth/academic-year";
import type { DbRelations } from "@leonardo/db";
import { schema } from "@leonardo/db";
import { uniq } from "es-toolkit";
import { and, eq, gte, inArray, isNull, sql } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { HTTPException } from "hono/http-exception";
import { getStrikeActiveCutoff } from "./strikes";

export async function resolvePriorityUserIds(
    userIds: string[],
    db: NodePgDatabase<DbRelations>,
): Promise<string[]> {
    const ids = uniq(userIds);

    if (ids.length === 0) {
        return [];
    }

    const found = await db
        .select({ id: schema.user.id })
        .from(schema.user)
        .where(inArray(schema.user.id, ids));

    const foundIds = new Set(found.map((row) => row.id));
    const missing = ids.filter((id) => !foundIds.has(id));

    if (missing.length > 0) {
        throw new HTTPException(400, {
            message: `User with ID "${missing[0]}" does not exist`,
        });
    }

    return ids;
}

type MembershipRow = {
    slug: string;
    name: string;
    type: string;
    isStudyProgramme?: boolean;
    isMaster?: boolean;
    startYear?: number | null;
    feideActive?: boolean | null;
};

export type UserPriorityFacts = {
    groupSlugs: Set<string>;
    classYear: number | null;
    supersededStudySlugs: Set<string>;
};

export function findSupersededStudySlugs(
    groups: readonly MembershipRow[],
): Set<string> {
    const superseded = new Set<string>();
    let hasActiveProgramme = false;

    for (const group of groups) {
        if (group.isStudyProgramme === false) continue;
        if (group.feideActive === true) hasActiveProgramme = true;
        if (group.feideActive === false) superseded.add(group.slug);
    }

    return hasActiveProgramme ? superseded : new Set<string>();
}

export function computeUserClassYear(
    groups: readonly MembershipRow[],
    now = new Date(),
): number | null {
    return computeClassStanding(groups, now).classYear;
}

export type ClassStanding = {
    classYear: number | null;
    isAlumni: boolean;
};

export function computeClassStanding(
    groups: readonly MembershipRow[],
    now = new Date(),
): ClassStanding {
    let current: MembershipRow | null = null;
    let latestCohort: number | null = null;

    for (const group of groups) {
        const type = group.type.toLowerCase();

        if (type === "study") {
            if (current === null || outranksForStudy(group, current)) {
                current = group;
            }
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

    const onMaster = current
        ? Boolean(current.isMaster) || isMasterStudySlug(current.slug)
        : false;

    const ownYear = current?.startYear ?? null;
    const startYear = ownYear ?? latestCohort;

    if (startYear === null) return { classYear: null, isAlumni: false };

    const base = computeClassYear(startYear, now);

    const candidates =
        onMaster && ownYear !== null
            ? [base + MASTER_CLASS_OFFSET]
            : onMaster
              ? [base + MASTER_CLASS_OFFSET, base]
              : [base];

    const ceiling = current
        ? programmeLength(current.slug)
        : onMaster
          ? MAX_CLASS_YEAR
          : MIN_CLASS_YEAR;

    for (const candidate of candidates) {
        const floor = onMaster ? MASTER_CLASS_OFFSET + 1 : MIN_CLASS_YEAR;
        if (candidate >= floor && candidate <= ceiling) {
            return { classYear: candidate, isAlumni: false };
        }
    }

    const finished =
        current !== null &&
        Math.min(...candidates) > programmeLength(current.slug);

    return { classYear: null, isAlumni: finished };
}

function outranksForStudy(a: MembershipRow, b: MembershipRow): boolean {
    if ((a.isStudyProgramme === false) !== (b.isStudyProgramme === false)) {
        return b.isStudyProgramme === false;
    }

    const rank = (active: boolean | null | undefined) =>
        active === true ? 2 : active === false ? 0 : 1;
    if (rank(a.feideActive) !== rank(b.feideActive)) {
        return rank(a.feideActive) > rank(b.feideActive);
    }

    const yearA = a.startYear ?? null;
    const yearB = b.startYear ?? null;
    if (yearA !== yearB) {
        if (yearA === null) return false;
        if (yearB === null) return true;
        return yearA > yearB;
    }

    const masterA = Boolean(a.isMaster) || isMasterStudySlug(a.slug);
    const masterB = Boolean(b.isMaster) || isMasterStudySlug(b.slug);
    if (masterA !== masterB) return masterA;

    return a.slug.localeCompare(b.slug) < 0;
}

function toMembershipRow(row: {
    slug: string;
    name: string;
    type: string;
    programmeId: number | null;
    programmeType: string | null;
    startYear: number | null;
    feideActive: boolean | null;
}): MembershipRow {
    return {
        slug: row.slug,
        name: row.name,
        type: row.type,
        isStudyProgramme: row.programmeId !== null,
        isMaster: row.programmeType === "master",
        startYear: row.startYear,
        feideActive: row.feideActive,
    };
}

const activeGroupsOnly = isNull(schema.group.archivedAt);

export async function getUserPriorityFacts(
    userId: string,
    db: NodePgDatabase<DbRelations>,
    now = new Date(),
): Promise<UserPriorityFacts> {
    const rows = await db
        .select({
            slug: schema.group.slug,
            name: schema.group.name,
            type: schema.group.type,
            programmeId: schema.studyProgram.id,
            programmeType: schema.studyProgram.type,
            startYear: schema.studyProgramMembership.startYear,
            feideActive: schema.studyProgramMembership.feideActive,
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
            and(eq(schema.groupMembership.userId, userId), activeGroupsOnly),
        );

    const membershipRows = rows.map(toMembershipRow);

    return {
        groupSlugs: new Set(rows.map((row) => row.slug)),
        classYear: computeUserClassYear(membershipRows, now),
        supersededStudySlugs: findSupersededStudySlugs(membershipRows),
    };
}

export interface EventPriorityRules {
    pools: Array<{ groupSlug: string | null; classYear: number | null }>;
    priorityUsers: Array<{ userId: string }>;
}

interface IsUserPrioritizedParams {
    userGroupSlugs: Set<string>;
    userClassYear: number | null;
    supersededStudySlugs?: Set<string>;
    event: EventPriorityRules;
    strikeCount: number;
    enforcesPreviousStrikes: boolean;
    isNamedIndividually: boolean;
}

export function matchesPriorityRules({
    userGroupSlugs,
    userClassYear,
    supersededStudySlugs,
    event,
    isNamedIndividually,
}: Omit<
    IsUserPrioritizedParams,
    "strikeCount" | "enforcesPreviousStrikes"
>): boolean {
    if (isNamedIndividually) {
        return true;
    }

    for (const pool of event.pools) {
        if (pool.groupSlug === null && pool.classYear === null) continue;

        if (pool.groupSlug !== null) {
            if (!userGroupSlugs.has(pool.groupSlug)) continue;
            if (supersededStudySlugs?.has(pool.groupSlug)) continue;
        }

        if (pool.classYear !== null && userClassYear !== pool.classYear) {
            continue;
        }

        return true;
    }

    return false;
}

export function isUserPrioritized({
    strikeCount,
    enforcesPreviousStrikes,
    ...rules
}: IsUserPrioritizedParams): boolean {
    if (enforcesPreviousStrikes && strikeCount >= 3) {
        return false;
    }

    return matchesPriorityRules(rules);
}

export type PrioritizationLookup = (userId: string) => boolean;

export async function loadPrioritization(
    userIds: string[],
    event: EventPriorityRules,
    enforcesPreviousStrikes: boolean,
    db: NodePgDatabase<DbRelations>,
    now = new Date(),
): Promise<PrioritizationLookup> {
    const ids = uniq(userIds);

    if (ids.length === 0) {
        return () => false;
    }

    const [memberships, strikes] = await Promise.all([
        db
            .select({
                userId: schema.groupMembership.userId,
                slug: schema.group.slug,
                name: schema.group.name,
                type: schema.group.type,
                programmeId: schema.studyProgram.id,
                programmeType: schema.studyProgram.type,
                startYear: schema.studyProgramMembership.startYear,
                feideActive: schema.studyProgramMembership.feideActive,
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
                    inArray(schema.groupMembership.userId, ids),
                    activeGroupsOnly,
                ),
            ),
        db
            .select({
                userId: schema.eventStrike.userId,
                total: sql<number>`coalesce(sum(${schema.eventStrike.count}), 0)::int`,
            })
            .from(schema.eventStrike)
            .where(
                and(
                    inArray(schema.eventStrike.userId, ids),
                    gte(schema.eventStrike.createdAt, getStrikeActiveCutoff()),
                ),
            )
            .groupBy(schema.eventStrike.userId),
    ]);

    const rowsByUser = new Map<string, MembershipRow[]>();
    for (const membership of memberships) {
        const rows = rowsByUser.get(membership.userId) ?? [];
        rows.push(toMembershipRow(membership));
        rowsByUser.set(membership.userId, rows);
    }

    const factsByUser = new Map<string, UserPriorityFacts>();
    for (const [userId, rows] of rowsByUser) {
        factsByUser.set(userId, {
            groupSlugs: new Set(rows.map((row) => row.slug)),
            classYear: computeUserClassYear(rows, now),
            supersededStudySlugs: findSupersededStudySlugs(rows),
        });
    }

    const strikesByUser = new Map<string, number>(
        strikes.map((row) => [row.userId, Number(row.total)]),
    );

    const namedIndividually = new Set(
        event.priorityUsers.map((entry) => entry.userId),
    );

    return (userId: string) => {
        const facts = factsByUser.get(userId);

        return isUserPrioritized({
            userGroupSlugs: facts?.groupSlugs ?? new Set<string>(),
            userClassYear: facts?.classYear ?? null,
            supersededStudySlugs: facts?.supersededStudySlugs,
            event,
            strikeCount: strikesByUser.get(userId) ?? 0,
            enforcesPreviousStrikes,
            isNamedIndividually: namedIndividually.has(userId),
        });
    };
}

interface Registration {
    userId: string;
    eventId: string;
    status: string;
    createdAt: Date;
}

export async function findSwapTarget(
    registeredUsers: Registration[],
    event: EventPriorityRules,
    enforcesPreviousStrikes: boolean,
    db: NodePgDatabase<DbRelations>,
    now = new Date(),
): Promise<Registration | null> {
    const protectedUsers = new Set(
        event.priorityUsers.map((user) => user.userId),
    );
    const registered = registeredUsers
        .filter(
            (r) => r.status === "registered" && !protectedUsers.has(r.userId),
        )
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

    const isPrioritized = await loadPrioritization(
        registered.map((r) => r.userId),
        event,
        enforcesPreviousStrikes,
        db,
        now,
    );

    for (const reg of registered) {
        if (!isPrioritized(reg.userId)) {
            return reg;
        }
    }

    return null;
}

export async function calculateWaitlistPositions(
    eventId: string,
    event: EventPriorityRules,
    enforcesPreviousStrikes: boolean,
    db: NodePgDatabase<DbRelations>,
    now = new Date(),
): Promise<Map<string, number>> {
    const waitlisted = await db.query.eventRegistration.findMany({
        where: { eventId, status: "waitlisted" },
        orderBy: { createdAt: "asc" },
    });

    const isPrioritized = await loadPrioritization(
        waitlisted.map((reg) => reg.userId),
        event,
        enforcesPreviousStrikes,
        db,
        now,
    );

    const prioritized: string[] = [];
    const nonPrioritized: string[] = [];

    for (const reg of waitlisted) {
        if (isPrioritized(reg.userId)) {
            prioritized.push(reg.userId);
        } else {
            nonPrioritized.push(reg.userId);
        }
    }

    return new Map(
        [...prioritized, ...nonPrioritized].map((userId, index) => [
            userId,
            index + 1,
        ]),
    );
}

export async function calculateWaitlistPosition(
    userId: string,
    eventId: string,
    event: EventPriorityRules,
    enforcesPreviousStrikes: boolean,
    db: NodePgDatabase<DbRelations>,
    now = new Date(),
): Promise<number> {
    const positions = await calculateWaitlistPositions(
        eventId,
        event,
        enforcesPreviousStrikes,
        db,
        now,
    );

    const position = positions.get(userId);

    if (position === undefined) {
        throw new Error(
            `User ${userId} not found in waitlist for event ${eventId}`,
        );
    }

    return position;
}
