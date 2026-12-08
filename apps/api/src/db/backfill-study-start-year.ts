import {
    currentAcademicYear,
    isMasterStudySlug,
} from "@leonardo/auth/academic-year";
import { countBy } from "es-toolkit";
import { DISABLED_TIMEOUTS, createDb, schema } from "@leonardo/db";
import { and, eq, isNull, sql } from "drizzle-orm";
import { env } from "~/lib/env";

type Candidate = {
    userId: string;
    userName: string;
    studyProgramId: number;
    programSlug: string;
    isMaster: boolean;
    cohortYears: number[];
    firstSeen: Date | null;
};

type Resolved =
    | { candidate: Candidate; year: number; via: "kullgruppe" | "created_at" }
    | { candidate: Candidate; year: null; via: "hoppes over"; why: string };

function resolve(candidate: Candidate): Resolved {
    if (candidate.isMaster) {
        if (!candidate.firstSeen) {
            return {
                candidate,
                year: null,
                via: "hoppes over",
                why: "ingen studiegruppe å lese created_at fra",
            };
        }
        return {
            candidate,
            year: currentAcademicYear(candidate.firstSeen),
            via: "created_at",
        };
    }

    if (candidate.cohortYears.length === 1) {
        return {
            candidate,
            year: candidate.cohortYears[0] as number,
            via: "kullgruppe",
        };
    }

    return {
        candidate,
        year: null,
        via: "hoppes over",
        why:
            candidate.cohortYears.length === 0
                ? "ingen kullgruppe"
                : `flere kullgrupper (${candidate.cohortYears.join(", ")})`,
    };
}

async function main() {
    const apply = process.argv.includes("--apply");

    const db = createDb({
        connectionString: env.DATABASE_URL,
        timeouts: DISABLED_TIMEOUTS,
    });

    const rows = await db
        .select({
            userId: schema.studyProgramMembership.userId,
            userName: schema.user.name,
            studyProgramId: schema.studyProgram.id,
            programSlug: schema.studyProgram.slug,
            programType: schema.studyProgram.type,
            firstSeen: schema.groupMembership.createdAt,
        })
        .from(schema.studyProgramMembership)
        .innerJoin(
            schema.studyProgram,
            eq(
                schema.studyProgram.id,
                schema.studyProgramMembership.studyProgramId,
            ),
        )
        .innerJoin(
            schema.user,
            eq(schema.user.id, schema.studyProgramMembership.userId),
        )
        .leftJoin(
            schema.groupMembership,
            and(
                eq(
                    schema.groupMembership.userId,
                    schema.studyProgramMembership.userId,
                ),
                eq(schema.groupMembership.groupSlug, schema.studyProgram.slug),
            ),
        )
        .where(isNull(schema.studyProgramMembership.startYear));

    const cohortRows = await db
        .select({
            userId: schema.groupMembership.userId,
            slug: schema.groupMembership.groupSlug,
        })
        .from(schema.groupMembership)
        .innerJoin(
            schema.group,
            eq(schema.group.slug, schema.groupMembership.groupSlug),
        )
        .where(sql`upper(${schema.group.type}) = 'STUDYYEAR'`);

    const cohortsByUser = new Map<string, number[]>();
    for (const row of cohortRows) {
        const year = Number.parseInt(row.slug, 10);
        if (!Number.isFinite(year)) continue;
        const list = cohortsByUser.get(row.userId) ?? [];
        list.push(year);
        cohortsByUser.set(row.userId, list);
    }

    const resolved = rows.map((row) =>
        resolve({
            userId: row.userId,
            userName: row.userName,
            studyProgramId: row.studyProgramId,
            programSlug: row.programSlug,
            isMaster:
                row.programType === "master" ||
                isMasterStudySlug(row.programSlug),
            cohortYears: (cohortsByUser.get(row.userId) ?? []).sort(),
            firstSeen: row.firstSeen,
        }),
    );

    const writable = resolved.filter(
        (r): r is Extract<Resolved, { year: number }> => r.year !== null,
    );
    const skipped = resolved.filter((r) => r.year === null);

    console.log(
        `${rows.length} rader uten startår. ${writable.length} kan fylles, ${skipped.length} hoppes over.\n`,
    );

    const byProgramme = countBy(
        writable,
        (r) => `${r.candidate.programSlug} (${r.via})`,
    );
    for (const [key, count] of Object.entries(byProgramme).sort()) {
        console.log(`  ${count.toString().padStart(4)}  ${key}`);
    }

    if (skipped.length > 0) {
        console.log("\nHoppes over:");
        for (const r of skipped) {
            if (r.year !== null) continue;
            console.log(
                `  ${r.candidate.userName} — ${r.candidate.programSlug}: ${r.why}`,
            );
        }
    }

    console.log("\nMasterrader i detalj (lista André går gjennom):");
    for (const r of writable) {
        if (!r.candidate.isMaster) continue;
        console.log(
            `  ${r.candidate.userName.padEnd(32)} ${r.year}  ` +
                `(kullgruppe: ${r.candidate.cohortYears.join(", ") || "ingen"})`,
        );
    }

    if (!apply) {
        console.log("\nTørrkjøring — ingenting er skrevet. Kjør med --apply.");
        return;
    }

    let written = 0;
    for (const r of writable) {
        const result = await db
            .update(schema.studyProgramMembership)
            .set({
                startYear: r.year,
                startYearSource: "derived",
                updatedAt: new Date(),
            })
            .where(
                and(
                    eq(
                        schema.studyProgramMembership.userId,
                        r.candidate.userId,
                    ),
                    eq(
                        schema.studyProgramMembership.studyProgramId,
                        r.candidate.studyProgramId,
                    ),
                    isNull(schema.studyProgramMembership.startYear),
                ),
            )
            .returning({ userId: schema.studyProgramMembership.userId });

        written += result.length;
    }

    console.log(`\nSkrev ${written} rader.`);
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
