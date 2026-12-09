import type {
    AuthContext,
    MiddlewareContext,
    MiddlewareOptions,
    OAuth2Tokens,
} from "better-auth";
import { decryptOAuthToken } from "better-auth/oauth2";
import { genericOAuth, type GenericOAuthUserInfo } from "better-auth/plugins";
import { and, eq, inArray, isNotNull, isNull, sql } from "drizzle-orm";
import type { AnyColumn, SQL } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { DbRelations } from "@leonardo/db";
import type { Campus, StudyYearSource } from "@leonardo/db/schema";
import {
    account,
    group,
    groupMembership,
    role,
    session,
    studyProgram,
    studyProgramMembership,
    user,
    userRole,
} from "@leonardo/db/schema";
import { env } from "@leonardo/core/env";
import { fetchWithTimeout } from "@leonardo/core/http";
import {
    currentAcademicYear,
    isMasterStudySlug,
    osloDateParts,
    programmeLength,
} from "./academic-year";
import { studyProgrammes } from "./study-programmes";

export type AuthCreateContext = {
    db: NodePgDatabase<DbRelations>;
};

const FEIDE_PROVIDER_ID = "feide";

const CREDENTIAL_PROVIDER_ID = "credential";

type ProgramCode = string;

const HOME_CAMPUS: Campus = "trondheim";

export { currentAcademicYear };

function isMultiCampusCode(code: string): boolean {
    return studyProgrammes().some((p) => p.multiCampus && p.feideCode === code);
}

const CAMPUS_COURSE_STEMS = [
    "IDAT",
    "ING",
    "IMA",
    "IST",
    "IFY",
    "IELE",
    "DCS",
] as const;

const CAMPUS_BY_LETTER: Record<string, Campus> = {
    T: "trondheim",
    G: "gjovik",
    A: "alesund",
};

type OpenIDProfile = {
    sub: string;
    name: string;
    email: string;
    "https://n.feide.no/claims/userid_sec"?: string[];
};

interface FeideGroup {
    id: string;
    type: string;
    displayName: string;

    membership?: {
        basic?: string;
        active?: boolean;
        displayName?: string;
        fsroles?: string[];
    };
}

export const feidePlugin = (db: NodePgDatabase<DbRelations>) =>
    genericOAuth({
        config:
            env.FEIDE_CLIENT_ID && env.FEIDE_CLIENT_SECRET
                ? [
                      {
                          providerId: FEIDE_PROVIDER_ID,
                          clientId: env.FEIDE_CLIENT_ID,
                          clientSecret: env.FEIDE_CLIENT_SECRET,
                          discoveryUrl:
                              "https://auth.dataporten.no/.well-known/openid-configuration",
                          disableProviderLogout: true,
                          disableImplicitSignUp: true,
                          scopes: [
                              "openid",
                              "userid",
                              "userid-feide",
                              "profile",
                              "groups-edu",
                              "email",
                          ],
                          getUserInfo: createGetUserInfo(db),
                      },
                  ]
                : [],
    });

export function isFeideCallback(middlewareContext: {
    path?: string;
    params?: Record<string, unknown>;
}): boolean {
    return (
        middlewareContext.path === "/callback/:id" &&
        middlewareContext.params?.id === FEIDE_PROVIDER_ID
    );
}

export const syncFeideHook: (
    middlewareCtx: MiddlewareContext<
        MiddlewareOptions,
        AuthContext & {
            returned?: unknown;
            responseHeaders?: Headers;
        }
    >,
    ctx: AuthCreateContext,
) => Promise<void> = async (middlewareContext, ctx) => {
    if (isFeideCallback(middlewareContext)) {
        const session = middlewareContext.context.newSession;
        if (!session) {
            console.warn(
                "Feide callback finished without a new session; skipping sync. If this was an account link, /koble-feide completes it.",
            );
            return;
        }

        await syncFeideForUser(
            ctx.db,
            session.user.id,
            feideTokenReader(middlewareContext.context),
        );
    }
};

export type ReadFeideToken = (stored: string) => Promise<string>;

export function feideTokenReader(
    authContext: Pick<AuthContext, "options" | "secretConfig">,
): ReadFeideToken {
    return async (stored) =>
        decryptOAuthToken(stored, authContext as AuthContext);
}

export class NoFeideAccountError extends Error {
    constructor() {
        super("No Feide account linked to user");
        this.name = "NoFeideAccountError";
    }
}

export async function syncFeideForUser(
    db: AuthCreateContext["db"],
    userId: string,
    readToken: ReadFeideToken,
): Promise<void> {
    const [feideAccount] = await db
        .select({ accessToken: account.accessToken, username: user.username })
        .from(account)
        .innerJoin(user, eq(user.id, account.userId))
        .where(
            and(
                eq(account.userId, userId),
                eq(account.providerId, FEIDE_PROVIDER_ID),
            ),
        )
        .limit(1);

    if (!feideAccount?.accessToken) {
        throw new NoFeideAccountError();
    }

    const token = await readToken(feideAccount.accessToken);

    if (feideAccount.username === null) {
        await backfillUsername(db, userId, token);
    }

    const who = `user ${userId}`;

    const { programs, campus } = await fetchValidStudyPrograms(token, who);
    const { allowed, campusRejected } = partitionByCampus(programs, campus);

    if (allowed.length === 0) {
        console.warn(
            `Feide login left ${who} without a study programme. Feide sent: ${
                programs.map((p) => p.code).join(", ") ||
                "(no Leonardo programme)"
            }. Held back by campus: ${
                campusRejected.map((p) => p.code).join(", ") || "(none)"
            }. Campus read as: ${campus ?? "unresolved"}.`,
        );
    }

    if (needsCampusFollowUp(allowed, campus)) {
        console.warn(
            `Could not resolve campus for ${who} on ${allowed.map((p) => p.code).join(", ")}; allowing.`,
        );
    }

    await applyFeideStudyPrograms(db, userId, allowed, campusRejected, campus);

    await queueForApprovalIfUnresolved(db, userId, who);
}

async function queueForApprovalIfUnresolved(
    db: AuthCreateContext["db"],
    userId: string,
    who: string,
): Promise<void> {
    const [baseline] = await db
        .select({ roleId: userRole.roleId })
        .from(userRole)
        .innerJoin(role, eq(role.id, userRole.roleId))
        .where(
            and(
                eq(userRole.userId, userId),
                inArray(role.name, ["member", "alumni"]),
            ),
        )
        .limit(1);

    if (baseline) return;

    const queued = await db
        .update(user)
        .set({ approvalStatus: "pending" })
        .where(and(eq(user.id, userId), isNull(user.approvalStatus)))
        .returning({ id: user.id });

    if (queued.length > 0) {
        console.warn(
            `Feide sync left ${who} without a baseline role; queued for admin approval.`,
        );
    }
}

export async function recoverMissingBaselineRole(
    db: AuthCreateContext["db"],
    userId: string,
    readToken: ReadFeideToken,
): Promise<void> {
    const [existing] = await db
        .select({ roleId: userRole.roleId })
        .from(userRole)
        .innerJoin(role, eq(role.id, userRole.roleId))
        .where(
            and(
                eq(userRole.userId, userId),
                inArray(role.name, ["member", "alumni"]),
            ),
        )
        .limit(1);

    if (existing) return;

    const [feideAccount] = await db
        .select({ id: account.id })
        .from(account)
        .where(
            and(
                eq(account.userId, userId),
                eq(account.providerId, FEIDE_PROVIDER_ID),
            ),
        )
        .limit(1);

    if (!feideAccount) return;

    console.warn(
        `User ${userId} signed in without a baseline role; retrying the Feide sync.`,
    );

    await syncFeideForUser(db, userId, readToken);
}

export async function applyFeideStudyPrograms(
    db: AuthCreateContext["db"],
    userId: string,
    allowed: StudyProgram[],
    campusRejected: StudyProgram[],
    campus: Campus | null,
    now = new Date(),
): Promise<void> {
    await db.transaction(async (tx) => {
        const groups = [
            ...allowed,
            ...(await keepExistingMemberships(tx, userId, campusRejected)),
        ];

        const existingCohortYears = await readCohortYears(tx, userId);

        const enrolment: BaselineProgramme[] = [];

        for (const feideGroup of groups) {
            const sp = await tx
                .select({ id: studyProgram.id, slug: studyProgram.slug })
                .from(studyProgram)
                .where(eq(studyProgram.feideCode, feideGroup.code))
                .limit(1);

            if (!sp[0]) {
                console.warn(
                    `User is part of unknown study program ${feideGroup}, skipping`,
                );
                continue;
            }

            const { id: studyProgramId, slug: programSlug } = sp[0];

            const derivedStartYear =
                feideGroup.startYear === null
                    ? await deriveStartYear(
                          tx,
                          userId,
                          programSlug,
                          existingCohortYears,
                          feideGroup.active,
                          now,
                      )
                    : null;

            const startYear = feideGroup.startYear ?? derivedStartYear;

            const startYearSource: StudyYearSource | null =
                feideGroup.startYear !== null
                    ? "feide"
                    : derivedStartYear !== null
                      ? "derived"
                      : null;

            const [before] = await tx
                .select({
                    startYear: studyProgramMembership.startYear,
                    startYearSource: studyProgramMembership.startYearSource,
                })
                .from(studyProgramMembership)
                .where(
                    and(
                        eq(studyProgramMembership.userId, userId),
                        eq(
                            studyProgramMembership.studyProgramId,
                            studyProgramId,
                        ),
                    ),
                )
                .limit(1);

            const [written] = await tx
                .insert(studyProgramMembership)
                .values({
                    userId,
                    studyProgramId,
                    startYear,
                    startYearSource,
                    confirmedCampus: campus,
                })
                .onConflictDoUpdate({
                    target: [
                        studyProgramMembership.userId,
                        studyProgramMembership.studyProgramId,
                    ],
                    set: {
                        startYear: sql`excluded.start_year`,
                        startYearSource: sql`excluded.start_year_source`,
                    },
                    setWhere: sql`
                        excluded.start_year IS NOT NULL
                        AND ${startYearSourceRank(sql`excluded.start_year_source`)}
                          > ${startYearSourceRank(studyProgramMembership.startYearSource)}
                    `,
                })
                .returning({
                    startYear: studyProgramMembership.startYear,
                    startYearSource: studyProgramMembership.startYearSource,
                });

            const stored = written ?? before;
            const effectiveStartYear = stored?.startYear ?? null;

            warnOnCohortDisagreement({
                userId,
                programSlug,
                feideStartYear: feideGroup.startYear,
                cohortYears: existingCohortYears,
                before,
                effectiveStartYear,
            });

            if (
                before?.startYearSource === "derived" &&
                before.startYear !== null &&
                before.startYear !== effectiveStartYear &&
                !isMasterStudySlug(programSlug)
            ) {
                await removeCohortMembership(tx, userId, before.startYear);
            }

            await tx
                .update(studyProgramMembership)
                .set({
                    feideActive: feideGroup.active,
                    feideCheckedAt: now,
                })
                .where(
                    and(
                        eq(studyProgramMembership.userId, userId),
                        eq(
                            studyProgramMembership.studyProgramId,
                            studyProgramId,
                        ),
                    ),
                );

            await confirmCampus(tx, userId, studyProgramId, campus);

            await syncDerivedStudyGroups(
                tx,
                userId,
                programSlug,
                effectiveStartYear,
            );

            await syncProgrammeLinkedGroups(tx, {
                userId,
                studyProgramId,
                programSlug,
                active: feideGroup.active,
                startYear: effectiveStartYear,
                now,
            });

            enrolment.push({
                programSlug,
                startYear: effectiveStartYear,
                active: feideGroup.active,
            });
        }

        await syncBaselineRoles(
            tx,
            userId,
            groups.some((g) => g.active),
            enrolment,
            now,
        );
    });
}

export async function syncBaselineRoles(
    tx: Transaction,
    userId: string,
    isActiveStudent: boolean,
    programmes: BaselineProgramme[] = [],
    now = new Date(),
): Promise<void> {
    const baselineRoles = await tx
        .select({ id: role.id, name: role.name })
        .from(role)
        .where(inArray(role.name, ["member", "alumni"]));

    const memberRole = baselineRoles.find((r) => r.name === "member");
    const alumniRole = baselineRoles.find((r) => r.name === "alumni");
    if (!memberRole && !alumniRole) return;

    let target: "member" | "alumni" | null = null;
    if (isActiveStudent) {
        target = "member";
    } else if (programmes.length > 0) {
        if (inRegistrationWindow(now)) return;

        if (programmes.some((p) => p.startYear === null)) return;

        target = programmes.every((p) =>
            hasFinishedProgramme(p.programSlug, p.startYear, now),
        )
            ? "alumni"
            : "member";
    } else {
        const studyHistory = await tx
            .select({
                slug: studyProgram.slug,
                startYear: studyProgramMembership.startYear,
            })
            .from(studyProgramMembership)
            .innerJoin(
                studyProgram,
                eq(studyProgram.id, studyProgramMembership.studyProgramId),
            )
            .where(
                and(
                    eq(studyProgramMembership.userId, userId),
                    isNotNull(studyProgramMembership.feideActive),
                ),
            );
        if (studyHistory.length === 0) return;

        if (
            !studyHistory.every((row) =>
                hasFinishedProgramme(row.slug, row.startYear, now),
            )
        ) {
            return;
        }

        target = "alumni";
    }

    const assign = async (roleId: number) => {
        await tx
            .insert(userRole)
            .values({ userId, roleId })
            .onConflictDoNothing();
    };
    const remove = async (roleId: number) => {
        await tx
            .delete(userRole)
            .where(
                and(eq(userRole.userId, userId), eq(userRole.roleId, roleId)),
            );
    };

    if (target === "member") {
        if (memberRole) await assign(memberRole.id);
        if (alumniRole) await remove(alumniRole.id);

        await tx
            .update(user)
            .set({ approvalStatus: "approved", approvedAt: new Date() })
            .where(
                and(eq(user.id, userId), eq(user.approvalStatus, "pending")),
            );
    } else if (target === "alumni") {
        if (alumniRole) await assign(alumniRole.id);
        if (memberRole) await remove(memberRole.id);
    } else {
        if (memberRole) await remove(memberRole.id);
        if (alumniRole) await remove(alumniRole.id);
    }
}

export async function confirmCampus(
    tx: Transaction,
    userId: string,
    studyProgramId: number,
    campus: Campus | null,
): Promise<void> {
    if (campus === null) return;

    await tx
        .update(studyProgramMembership)
        .set({ confirmedCampus: campus })
        .where(
            and(
                eq(studyProgramMembership.userId, userId),
                eq(studyProgramMembership.studyProgramId, studyProgramId),
                isNull(studyProgramMembership.confirmedCampus),
            ),
        );
}

export async function keepExistingMemberships(
    tx: Transaction,
    userId: string,
    campusRejected: StudyProgram[],
): Promise<StudyProgram[]> {
    if (campusRejected.length === 0) return [];

    const confirmed = await tx
        .select({ code: studyProgram.feideCode })
        .from(studyProgramMembership)
        .innerJoin(
            studyProgram,
            eq(studyProgram.id, studyProgramMembership.studyProgramId),
        )
        .where(
            and(
                eq(studyProgramMembership.userId, userId),
                eq(studyProgramMembership.confirmedCampus, HOME_CAMPUS),
            ),
        );

    const confirmedCodes = new Set(confirmed.map((c) => c.code));
    const kept = campusRejected.filter((p) => confirmedCodes.has(p.code));

    for (const p of campusRejected) {
        console.warn(
            confirmedCodes.has(p.code)
                ? `User ${userId} reads as another campus on ${p.code} but was confirmed in Trondheim earlier; keeping access.`
                : `User ${userId} rejected from ${p.code}: studies at another campus, never confirmed in Trondheim.`,
        );
    }

    return kept;
}

type Transaction = Parameters<
    Parameters<NodePgDatabase<DbRelations>["transaction"]>[0]
>[0];

function startYearSourceRank(source: SQL | AnyColumn): SQL<number> {
    return sql<number>`(CASE ${source}
        WHEN 'manual' THEN 4
        WHEN 'feide' THEN 3
        WHEN 'migrated' THEN 2
        WHEN 'derived' THEN 1
        ELSE 0
    END)`;
}

async function readCohortYears(
    tx: Transaction,
    userId: string,
): Promise<number[]> {
    const rows = await tx
        .select({ slug: groupMembership.groupSlug })
        .from(groupMembership)
        .innerJoin(group, eq(group.slug, groupMembership.groupSlug))
        .where(
            and(
                eq(groupMembership.userId, userId),
                sql`upper(${group.type}) = 'STUDYYEAR'`,
            ),
        );

    return rows
        .map((row) => Number.parseInt(row.slug, 10))
        .filter((year) => Number.isFinite(year));
}

async function deriveStartYear(
    tx: Transaction,
    userId: string,
    programSlug: string,
    cohortYears: readonly number[],
    active: boolean,
    now: Date,
): Promise<number | null> {
    if (!isMasterStudySlug(programSlug) && cohortYears.length === 1) {
        return cohortYears[0] as number;
    }

    const [membership] = await tx
        .select({ createdAt: groupMembership.createdAt })
        .from(groupMembership)
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.groupSlug, programSlug),
            ),
        )
        .limit(1);

    if (membership) return currentAcademicYear(membership.createdAt);

    return active ? currentAcademicYear(now) : null;
}

function warnOnCohortDisagreement({
    userId,
    programSlug,
    feideStartYear,
    cohortYears,
    before,
    effectiveStartYear,
}: {
    userId: string;
    programSlug: string;
    feideStartYear: number | null;
    cohortYears: readonly number[];
    before?: {
        startYear: number | null;
        startYearSource: StudyYearSource | null;
    };
    effectiveStartYear: number | null;
}): void {
    if (feideStartYear === null || isMasterStudySlug(programSlug)) return;

    const stoodItsGround =
        before?.startYear != null && effectiveStartYear === before.startYear;

    if (stoodItsGround && effectiveStartYear !== feideStartYear) {
        console.warn(
            `User ${userId} keeps cohort ${effectiveStartYear} (${before?.startYearSource ?? "unset"}) on ${programSlug}; Feide now says ${feideStartYear}. Only a manual correction can change a stored year.`,
        );
        return;
    }

    if (cohortYears.length > 0 && !cohortYears.includes(feideStartYear)) {
        console.warn(
            `User ${userId} got cohort ${feideStartYear} from Feide on ${programSlug} but already belongs to cohort group ${cohortYears.join(", ")}. Storing ${effectiveStartYear}, which now decides their class level.`,
        );
    }
}

async function removeCohortMembership(
    tx: Transaction,
    userId: string,
    year: number,
): Promise<void> {
    await tx
        .delete(groupMembership)
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.groupSlug, String(year)),
            ),
        );
}

export const FEIDE_CHECK_MAX_AGE_DAYS = 120;

export function isFeideCheckCurrent(
    checkedAt: Date | null | undefined,
    now: Date = new Date(),
): boolean {
    if (!checkedAt) return false;

    const age = now.getTime() - checkedAt.getTime();
    return age < FEIDE_CHECK_MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
}

function inRegistrationWindow(now: Date): boolean {
    const [, month, day] = osloDateParts(now);
    const autumn = month === 7 || (month === 8 && day <= 15);
    const spring = month === 0 || (month === 1 && day <= 15);
    return autumn || spring;
}

function hasFinishedProgramme(
    programSlug: string,
    startYear: number | null,
    now: Date,
): boolean {
    if (startYear === null) return false;
    if (inRegistrationWindow(now)) return false;

    return (
        currentAcademicYear(now) - startYear + 1 > programmeLength(programSlug)
    );
}

async function syncProgrammeLinkedGroups(
    tx: Transaction,
    params: {
        userId: string;
        studyProgramId: number;
        programSlug: string;
        active: boolean;
        startYear: number | null;
        now: Date;
    },
): Promise<void> {
    const { userId, studyProgramId, programSlug, active, startYear, now } =
        params;

    const linked = await tx
        .select({ slug: group.slug, finesAdminId: group.finesAdminId })
        .from(group)
        .where(eq(group.studyProgramId, studyProgramId));

    if (linked.length === 0) return;

    for (const linkedGroup of linked) {
        if (active) {
            await tx
                .insert(groupMembership)
                .values({
                    userId,
                    groupSlug: linkedGroup.slug,
                    role: "member",
                })
                .onConflictDoNothing();
            continue;
        }

        if (!hasFinishedProgramme(programSlug, startYear, now)) continue;

        await removeFromProgrammeGroup(tx, {
            userId,
            groupSlug: linkedGroup.slug,
            finesAdminId: linkedGroup.finesAdminId,
            studyProgramId,
        });
    }
}

async function removeFromProgrammeGroup(
    tx: Transaction,
    params: {
        userId: string;
        groupSlug: string;
        finesAdminId: string | null;
        studyProgramId: number;
    },
): Promise<void> {
    const { userId, groupSlug, finesAdminId, studyProgramId } = params;

    const [leaving] = await tx
        .select({ role: groupMembership.role })
        .from(groupMembership)
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.groupSlug, groupSlug),
            ),
        )
        .limit(1);

    if (!leaving) return;

    const wasLeader = leaving.role === "leader";
    const wasFinesAdmin = finesAdminId === userId;

    await tx
        .delete(groupMembership)
        .where(
            and(
                eq(groupMembership.userId, userId),
                eq(groupMembership.groupSlug, groupSlug),
            ),
        );

    if (!wasLeader && !wasFinesAdmin) return;

    let leaderId: string | null = null;

    if (wasLeader) {
        const [successor] = await tx
            .select({ userId: groupMembership.userId })
            .from(groupMembership)
            .innerJoin(
                studyProgramMembership,
                and(
                    eq(studyProgramMembership.userId, groupMembership.userId),
                    eq(studyProgramMembership.studyProgramId, studyProgramId),
                ),
            )
            .where(
                and(
                    eq(groupMembership.groupSlug, groupSlug),
                    eq(studyProgramMembership.feideActive, true),
                ),
            )
            .orderBy(
                sql`${studyProgramMembership.startYear} asc nulls last`,
                groupMembership.createdAt,
                groupMembership.userId,
            )
            .limit(1);

        if (successor) {
            await tx
                .update(groupMembership)
                .set({ role: "leader" })
                .where(
                    and(
                        eq(groupMembership.userId, successor.userId),
                        eq(groupMembership.groupSlug, groupSlug),
                    ),
                );
            leaderId = successor.userId;
        }
    } else {
        const [current] = await tx
            .select({ userId: groupMembership.userId })
            .from(groupMembership)
            .where(
                and(
                    eq(groupMembership.groupSlug, groupSlug),
                    eq(groupMembership.role, "leader"),
                ),
            )
            .limit(1);
        leaderId = current?.userId ?? null;
    }

    if (wasFinesAdmin && leaderId) {
        await tx
            .update(group)
            .set({ finesAdminId: leaderId })
            .where(eq(group.slug, groupSlug));
    }
}

export async function syncDerivedStudyGroups(
    tx: Transaction,
    userId: string,
    programSlug: string,
    startYear: number | null,
): Promise<void> {
    const studyYearSlug =
        startYear === null || isMasterStudySlug(programSlug)
            ? null
            : String(startYear);

    if (studyYearSlug !== null) {
        await tx
            .insert(group)
            .values({
                slug: studyYearSlug,
                name: studyYearSlug,
                type: "STUDYYEAR",
                finesInfo: "",
                finesActivated: false,
            })
            .onConflictDoNothing();
    }

    const wanted =
        studyYearSlug === null ? [programSlug] : [programSlug, studyYearSlug];

    const existingGroups = await tx
        .select({ slug: group.slug })
        .from(group)
        .where(inArray(group.slug, wanted));

    if (!existingGroups.some((g) => g.slug === programSlug)) {
        console.warn(
            `No group for study programme '${programSlug}'; skipping derived membership. Has the seed run?`,
        );
    }

    const memberships = existingGroups.map((g) => ({
        userId,
        groupSlug: g.slug,
        role: "member" as const,
    }));

    if (memberships.length > 0) {
        await tx
            .insert(groupMembership)
            .values(memberships)
            .onConflictDoNothing();
    }
}

export interface BaselineProgramme {
    programSlug: string;
    startYear: number | null;
    active: boolean;
}

interface StudyProgram {
    code: ProgramCode;
    startYear: number | null;
    active: boolean;
}

export function partitionByCampus(
    programs: StudyProgram[],
    campus: Campus | null,
): { allowed: StudyProgram[]; campusRejected: StudyProgram[] } {
    const rejects =
        campus !== null &&
        campus !== HOME_CAMPUS &&
        ((p: StudyProgram) => isMultiCampusCode(p.code));

    if (!rejects) return { allowed: programs, campusRejected: [] };

    return {
        allowed: programs.filter((p) => !rejects(p)),
        campusRejected: programs.filter(rejects),
    };
}

export function needsCampusFollowUp(
    programs: StudyProgram[],
    campus: Campus | null,
): boolean {
    return campus === null && programs.some((p) => isMultiCampusCode(p.code));
}

async function fetchValidStudyPrograms(
    accessToken: string,
    who: string,
): Promise<{ programs: StudyProgram[]; campus: Campus | null }> {
    const response = await fetchWithTimeout(
        "https://groups-api.dataporten.no/groups/me/groups?showAll=true",
        { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!response.ok) {
        throw new Error("Failed to fetch user groups");
    }

    const groups = (await response.json()) as FeideGroup[];

    if (groups.length === 0) {
        console.warn(
            `Feide groups API returned no groups at all for ${who}; is \`groups-edu\` released to this service?`,
        );
    }

    const programs = parseValidStudyPrograms(groups);

    const yearMissing =
        programs.length > 0 && programs.every((p) => p.startYear === null);

    if (groups.length > 0 && (programs.length === 0 || yearMissing)) {
        const cohorts = groups.filter((g) => g.type === "fc:fs:kull");
        const typeCounts = Object.entries(
            groups.reduce<Record<string, number>>((acc, g) => {
                acc[g.type] = (acc[g.type] ?? 0) + 1;
                return acc;
            }, {}),
        )
            .map(([type, count]) => `${type}×${count}`)
            .join(", ");

        const nonCourse = groups.filter((g) => g.type !== "fc:fs:emne");

        const problem =
            programs.length === 0
                ? "no Leonardo study programme"
                : `no cohort year for ${programs.map((p) => p.code).join(", ")}`;

        console.warn(
            `Feide returned ${groups.length} groups for ${who} but ${problem}. Types: ${typeCounts}. Cohort ids: ${
                cohorts.map((g) => g.id).join(", ") || "(none)"
            }. Non-course groups: ${
                JSON.stringify(nonCourse).slice(0, 2000) || "(none)"
            }`,
        );
    }

    for (const [code, cohorts] of cohortGroupsByProgramme(groups)) {
        const years = new Set(
            cohorts.map((c) => c.year).filter((y) => y !== null),
        );
        if (years.size < 2) continue;

        console.warn(
            `Feide sent ${cohorts.length} cohorts for ${code} to ${who}, with ${years.size} distinct years. Parser kept ${
                programs.find((p) => p.code === code)?.startYear ?? "none"
            }. Cohorts: ${cohorts
                .map((c) => `${c.id} (active=${c.active})`)
                .join(", ")}`,
        );
    }

    return {
        programs,
        campus: resolveCampus(groups),
    };
}

export function campusOfCourseCode(courseCode: string): Campus | null {
    const match = /^([A-Z]+)\d/.exec(courseCode);
    const stem = match?.[1];
    if (!stem) return null;

    const family = stem.slice(0, -1);
    const letter = stem.slice(-1);

    if (!CAMPUS_COURSE_STEMS.some((s) => s === family)) return null;
    return CAMPUS_BY_LETTER[letter] ?? null;
}

export function resolveCampus(groups: FeideGroup[]): Campus | null {
    const courses = groups.filter((g) => g.type === "fc:fs:emne");

    const reportsActivity = courses.some(
        (g) => typeof g.membership?.active === "boolean",
    );

    const voters = reportsActivity
        ? courses.filter((g) => g.membership?.active === true)
        : courses;

    const votes = new Map<Campus, number>();

    for (const g of voters) {
        const courseCode = g.id.split(":")[5];
        if (!courseCode) continue;

        const campus = campusOfCourseCode(courseCode);
        if (campus) votes.set(campus, (votes.get(campus) ?? 0) + 1);
    }

    let best: Campus | null = null;
    let bestCount = 0;
    let tied = false;

    for (const [campus, count] of votes) {
        if (count > bestCount) {
            best = campus;
            bestCount = count;
            tied = false;
        } else if (count === bestCount) {
            tied = true;
        }
    }

    return tied ? null : best;
}

function isAllowedCode(code: string | undefined): code is ProgramCode {
    return (
        code !== undefined &&
        studyProgrammes().some((p) => p.feideCode === code)
    );
}

export function cohortGroupsByProgramme(
    groups: FeideGroup[],
): Map<ProgramCode, { id: string; year: number | null; active: boolean }[]> {
    const byCode = new Map<
        ProgramCode,
        { id: string; year: number | null; active: boolean }[]
    >();

    for (const g of groups) {
        if (g.type !== "fc:fs:kull") continue;

        const parts = g.id.split(":");
        const code = parts.at(-2);
        if (!isAllowedCode(code)) continue;

        const raw = parts.at(-1);
        const parsed = raw ? Number.parseInt(raw.substring(0, 4)) : Number.NaN;
        const year =
            !Number.isNaN(parsed) && parsed >= 2000 && parsed <= 3000
                ? parsed
                : null;

        const entry = byCode.get(code) ?? [];
        entry.push({ id: g.id, year, active: g.membership?.active === true });
        byCode.set(code, entry);
    }

    return byCode;
}

export function parseValidStudyPrograms(groups: FeideGroup[]): StudyProgram[] {
    const startYears = pickStartYears(groups);
    const byCode = new Map<ProgramCode, StudyProgram>();

    for (const g of groups) {
        let code: string | undefined;

        if (g.type === "fc:fs:prg") {
            code = g.id.split(":").at(-1);
        } else if (g.type === "fc:fs:kull") {
            const parts = g.id.split(":");
            code = parts.at(-2);

            const raw = parts.at(-1);
            const parsed = raw
                ? Number.parseInt(raw.substring(0, 4))
                : Number.NaN;

            if (
                raw &&
                (Number.isNaN(parsed) || parsed < 2000 || parsed > 3000)
            ) {
                console.warn(
                    `Ignoring Feide cohort with unexpected start year: ${g.id}`,
                );
            }
        } else {
            continue;
        }

        if (!isAllowedCode(code)) continue;

        const active = g.membership?.active === true;
        const existing = byCode.get(code);

        byCode.set(code, {
            code,
            startYear: startYears.get(code) ?? null,
            active: (existing?.active ?? false) || active,
        });
    }

    return [...byCode.values()];
}

function pickStartYears(groups: FeideGroup[]): Map<ProgramCode, number> {
    const picked = new Map<ProgramCode, number>();

    for (const [code, cohorts] of cohortGroupsByProgramme(groups)) {
        const dated = cohorts.filter(
            (c): c is typeof c & { year: number } => c.year !== null,
        );
        const active = dated.filter((c) => c.active);
        const candidates = active.length > 0 ? active : dated;

        if (candidates.length === 0) continue;

        picked.set(code, Math.max(...candidates.map((c) => c.year)));
    }

    return picked;
}

export function isNtnuAddress(email: string | undefined): boolean {
    return /@(stud\.)?ntnu\.no$/i.test(email?.trim() ?? "");
}

export function feideUsernameOf(profile: {
    "https://n.feide.no/claims/userid_sec"?: string[];
}): string | null {
    for (const id of profile["https://n.feide.no/claims/userid_sec"] ?? []) {
        const match = /^feide:([^@]+)@ntnu\.no$/i.exec(id);
        if (match?.[1]) return match[1].toLowerCase();
    }
    return null;
}

function describeUserIdClaims(profile: Record<string, unknown>): string {
    const keys = [
        "https://n.feide.no/claims/userid_sec",
        "dataporten-userid_sec",
        "connect-userid_sec",
    ];

    return keys
        .map((key) => {
            const raw = profile[key];
            if (raw === undefined) return `${key}: absent`;
            if (Array.isArray(raw)) {
                const prefixes = raw.map((v) => `${String(v).split(":")[0]}:…`);
                return `${key}: array(${raw.length}) [${prefixes.join(", ")}]`;
            }
            if (typeof raw === "string") {
                return `${key}: string(${raw.length}) "${raw.split(":")[0]}:…"`;
            }
            return `${key}: ${typeof raw}`;
        })
        .join("; ");
}

export async function resolveMigratedEmail(
    db: NodePgDatabase<DbRelations>,
    profile: OpenIDProfile,
): Promise<string | null> {
    const username = feideUsernameOf(profile);
    if (!username) {
        return null;
    }

    const [match] = await db
        .select({
            id: user.id,
            email: user.email,
            approvalStatus: user.approvalStatus,
        })
        .from(user)
        .where(eq(user.username, username))
        .limit(1);

    if (!match) {
        return null;
    }

    if (
        match.approvalStatus !== null &&
        match.email.trim().toLowerCase() !== `${username}@stud.ntnu.no`
    ) {
        return null;
    }

    const [feideLink] = await db
        .select({ id: account.id })
        .from(account)
        .where(
            and(
                eq(account.userId, match.id),
                eq(account.providerId, FEIDE_PROVIDER_ID),
            ),
        )
        .limit(1);

    return feideLink ? null : match.email;
}

export async function revokeUnprovenCredentials(
    db: NodePgDatabase<DbRelations>,
    userId: string,
): Promise<boolean> {
    const [owner] = await db
        .select({ emailVerified: user.emailVerified })
        .from(user)
        .where(eq(user.id, userId))
        .limit(1);

    if (!owner || owner.emailVerified) {
        return false;
    }

    const revoked = await db
        .delete(account)
        .where(
            and(
                eq(account.userId, userId),
                eq(account.providerId, CREDENTIAL_PROVIDER_ID),
            ),
        )
        .returning({ id: account.id });

    if (revoked.length === 0) {
        return false;
    }

    await db.delete(session).where(eq(session.userId, userId));

    noteRevokedPassword(userId);

    console.warn(
        `Revoked ${revoked.length} unproven credential account(s) for user ${userId} on Feide link: the password predated any proof of the address.`,
    );

    return true;
}

const revokedPasswords = new Map<string, number>();

const REVOKED_PASSWORD_TTL_MS = 60_000;

function noteRevokedPassword(userId: string): void {
    const now = Date.now();
    for (const [id, at] of revokedPasswords) {
        if (now - at > REVOKED_PASSWORD_TTL_MS) revokedPasswords.delete(id);
    }
    revokedPasswords.set(userId, now);
}

function consumeRevokedPassword(userId: string): boolean {
    const at = revokedPasswords.get(userId);
    if (at === undefined) return false;

    revokedPasswords.delete(userId);
    return Date.now() - at <= REVOKED_PASSWORD_TTL_MS;
}

export function passwordSetupRedirect(
    location: string,
    frontendUrl: string,
): string | null {
    let current: URL;
    let frontend: URL;
    try {
        current = new URL(location);
        frontend = new URL(frontendUrl);
    } catch {
        return null;
    }

    if (current.pathname === "/velg-passord") {
        return null;
    }

    const target = new URL("/velg-passord", frontend);

    target.searchParams.set(
        "redirectTo",
        current.origin === frontend.origin
            ? `${current.pathname}${current.search}`
            : "/",
    );

    target.searchParams.set("passwordRevoked", "1");

    return target.toString();
}

export const redirectToPasswordSetupAfterRevoke: (
    middlewareCtx: MiddlewareContext<
        MiddlewareOptions,
        AuthContext & {
            returned?: unknown;
            responseHeaders?: Headers;
        }
    >,
    frontendUrl: string,
) => void = (middlewareContext, frontendUrl) => {
    if (!isFeideCallback(middlewareContext)) {
        return;
    }

    const session = middlewareContext.context.newSession;
    if (!session || !consumeRevokedPassword(session.user.id)) {
        return;
    }

    const headers = middlewareContext.context.responseHeaders;
    const location = headers?.get("location");
    if (!headers || !location) {
        return;
    }

    const next = passwordSetupRedirect(location, frontendUrl);
    if (next) {
        headers.set("location", next);
    }
};

async function fetchFeideProfile(accessToken: string): Promise<OpenIDProfile> {
    const response = await fetchWithTimeout(
        "https://auth.dataporten.no/openid/userinfo",
        { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!response.ok) {
        throw new Error("Failed to fetch user info");
    }

    return (await response.json()) as OpenIDProfile;
}

async function backfillUsername(
    db: AuthCreateContext["db"],
    userId: string,
    accessToken: string,
): Promise<string | null> {
    let username: string | null = null;
    try {
        username = feideUsernameOf(await fetchFeideProfile(accessToken));
    } catch (error) {
        console.warn(
            `Could not read the Feide profile to fill in a username for user ${userId}:`,
            error,
        );
        return null;
    }

    if (!username) {
        console.warn(
            `Feide userinfo carried no usable userid_sec claim, so user ${userId} keeps an empty username and cannot sign in with a password.`,
        );
        return null;
    }

    const [taken] = await db
        .select({ id: user.id })
        .from(user)
        .where(eq(user.username, username))
        .limit(1);

    if (taken) {
        if (taken.id !== userId) {
            console.warn(
                `The Feide username already belongs to user ${taken.id}; leaving user ${userId} without one.`,
            );
        }
        return null;
    }

    await db
        .update(user)
        .set({ username, displayUsername: username })
        .where(and(eq(user.id, userId), isNull(user.username)));

    return username;
}

const createGetUserInfo =
    (db: NodePgDatabase<DbRelations>) =>
    async (tokens: OAuth2Tokens): Promise<GenericOAuthUserInfo> => {
        if (!tokens.accessToken) {
            throw new Error("No access token provided");
        }

        const profile = await fetchFeideProfile(tokens.accessToken);

        if (!feideUsernameOf(profile)) {
            console.warn(
                `Feide userinfo carried no usable userid_sec claim, so a migrated account cannot be matched by username. Claims received: ${Object.keys(profile).join(", ")}. ${describeUserIdClaims(profile)}`,
            );
        }

        const migratedEmail = await resolveMigratedEmail(db, profile);

        return {
            sub: profile.sub,
            name: profile.name,
            email: migratedEmail ?? profile.email,
            emailVerified:
                migratedEmail !== null || isNtnuAddress(profile.email),
            image: undefined,
        };
    };
