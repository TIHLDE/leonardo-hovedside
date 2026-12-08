import { env } from "@leonardo/core/env";
import { DISABLED_TIMEOUTS, createDb, schema } from "@leonardo/db";
import { and, asc, eq } from "drizzle-orm";

const db = createDb({
    connectionString: env.DATABASE_URL,
    timeouts: DISABLED_TIMEOUTS,
});

const FEIDE_PROVIDER_ID = "feide";

type Row = {
    userId: string;
    name: string;
    username: string | null;
    email: string;
    feideActive: boolean | null;
    feideCheckedAt: Date | null;
    hasFeideAccount: boolean;
};

async function main() {
    const [slug, ...flags] = process.argv.slice(2);
    const showEmails = flags.includes("--emails");

    if (!slug) {
        console.error(
            "Usage: bun run src/scripts/fines-eligibility-report.ts <group-slug> [--emails]",
        );
        process.exit(1);
    }

    const group = await db.query.group.findFirst({
        where: { slug },
    });

    if (!group) {
        console.error(`No group with slug "${slug}".`);
        process.exit(1);
    }

    const isStudyGroup = group.type.toLowerCase() === "study";

    const program = isStudyGroup
        ? await db.query.studyProgram.findFirst({
              where: { slug },
          })
        : null;

    if (isStudyGroup && !program) {
        console.error(
            `Group "${slug}" is a STUDY group but no study_program has that slug — nobody can pass the fines check until one does.`,
        );
        process.exit(1);
    }

    const members = await db
        .select({
            userId: schema.groupMembership.userId,
            name: schema.user.name,
            username: schema.user.username,
            email: schema.user.email,
        })
        .from(schema.groupMembership)
        .innerJoin(
            schema.user,
            eq(schema.user.id, schema.groupMembership.userId),
        )
        .where(eq(schema.groupMembership.groupSlug, slug))
        .orderBy(asc(schema.user.name));

    const rows: Row[] = [];

    for (const member of members) {
        const [enrolment] = program
            ? await db
                  .select({
                      feideActive: schema.studyProgramMembership.feideActive,
                      feideCheckedAt:
                          schema.studyProgramMembership.feideCheckedAt,
                  })
                  .from(schema.studyProgramMembership)
                  .where(
                      and(
                          eq(
                              schema.studyProgramMembership.userId,
                              member.userId,
                          ),
                          eq(
                              schema.studyProgramMembership.studyProgramId,
                              program.id,
                          ),
                      ),
                  )
                  .limit(1)
            : [];

        const [feideAccount] = await db
            .select({ id: schema.account.id })
            .from(schema.account)
            .where(
                and(
                    eq(schema.account.userId, member.userId),
                    eq(schema.account.providerId, FEIDE_PROVIDER_ID),
                ),
            )
            .limit(1);

        rows.push({
            ...member,
            feideActive: enrolment?.feideActive ?? null,
            feideCheckedAt: enrolment?.feideCheckedAt ?? null,
            hasFeideAccount: Boolean(feideAccount),
        });
    }

    const eligible = rows.filter((r) => r.feideActive === true);
    const lapsed = rows.filter((r) => r.feideActive === false);
    const unknown = rows.filter((r) => r.feideActive === null);
    const unknownWithFeide = unknown.filter((r) => r.hasFeideAccount);
    const unknownWithoutFeide = unknown.filter((r) => !r.hasFeideAccount);

    const list = (label: string, group_: Row[]) => {
        console.log(`\n${label} (${group_.length})`);
        for (const r of group_) {
            const checked = r.feideCheckedAt
                ? ` sist sjekket ${r.feideCheckedAt.toISOString().slice(0, 10)}`
                : "";
            console.log(
                `  ${r.name} (${r.username ?? "uten brukernavn"})${checked}`,
            );
        }
        if (showEmails && group_.length > 0) {
            console.log(`  → ${group_.map((r) => r.email).join(", ")}`);
        }
    };

    console.log(`\n${group.name} (${group.slug}) — type ${group.type}`);
    console.log(`Botsystem: ${group.finesActivated ? "på" : "AV"}`);
    console.log(`Botsjef: ${group.finesAdminId ?? "ingen satt"}`);
    console.log(`Medlemmer: ${rows.length}`);

    if (!isStudyGroup) {
        console.log(
            "\nIkke en studiegruppe — medlemskap er hele regelen her, så alle medlemmene kan gi og lese bøter.",
        );
        return;
    }

    list("Har tilgang nå — Feide bekrefter aktivt studium", eligible);
    list(
        "Én Feide-innlogging unna — konto koblet, aldri synket",
        unknownWithFeide,
    );
    list(
        "Må koble Feide først — ingen Feide-konto på brukeren",
        unknownWithoutFeide,
    );
    list("Feide sier ikke lenger student — alumni", lapsed);

    console.log(
        `\nOppsummert: ${eligible.length} har tilgang, ${unknownWithFeide.length + unknownWithoutFeide.length} kan få den ved å logge inn med Feide, ${lapsed.length} er alumni.`,
    );

    if (!group.finesAdminId) {
        console.log(
            "\nNB: ingen botsjef er satt, så ingen kan godkjenne, avvise eller markere bøter som betalt.",
        );
    }
}

main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error(error);
        process.exit(1);
    });
