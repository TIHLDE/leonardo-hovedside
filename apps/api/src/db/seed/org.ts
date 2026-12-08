import { type DbSchema, schema } from "@leonardo/db";
import type { InferInsertModel } from "drizzle-orm";
import { and, eq, inArray, isNull } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";
import { BOARD_GROUP_SLUG } from "~/lib/group";

const ROLE_ADMIN_PERMISSIONS = [
    "roles:view",
    "roles:create",
    "roles:update",
    "roles:delete",
    "roles:assign",
];

const BOARD_EXCLUDED_PREFIXES = [
    "roles:",
    "api-keys:",
    "oauth-clients:",
    "applications:expense:",
    "applications:sports-support:",
] as const;

const BOARD_EXCLUDED = new Set([
    "root",
    "events:payments:refund",
    "applications:view",
    "applications:manage",
]);

async function groupMemberGlobalPermissions(): Promise<
    Record<string, string[]>
> {
    const { PERMISSIONS } = await import("@leonardo/auth/rbac");

    return {
        webba: Array.from(PERMISSIONS).filter((p) => p !== "root"),
        styret: Array.from(PERMISSIONS).filter(
            (p) =>
                !BOARD_EXCLUDED.has(p) &&
                !BOARD_EXCLUDED_PREFIXES.some((prefix) => p.startsWith(prefix)),
        ),
    };
}

export async function backfillGroupData({ db }: AppContext) {
    for (const [groupSlug, permissions] of Object.entries(
        await groupMemberGlobalPermissions(),
    )) {
        const existingGroup = await db.query.group.findFirst({
            where: { slug: groupSlug },
        });
        if (!existingGroup) continue;
        if ((existingGroup.memberGlobalPermissions ?? []).length > 0) continue;

        await db
            .update(schema.group)
            .set({ memberGlobalPermissions: permissions })
            .where(eq(schema.group.slug, groupSlug));
    }
}

const INSTITUTES: {
    slug: string;
    shortName: string;
    name: string;
    groupSlugs: string[];
}[] = [
    {
        slug: "idi",
        shortName: "IDI",
        name: "Institutt for datateknologi og informatikk",
        groupSlugs: [
            "dataingenir",
            "digital-forretningsutvikling",
            "digital-samhandling",
            "drift-studie",
            "informasjonsbehandling",
        ],
    },
    {
        slug: "iik",
        shortName: "IIK",
        name: "Institutt for informasjonssikkerhet og kommunikasjonsteknologi",
        groupSlugs: ["digital-infrastruktur-og-cybersikkerhet"],
    },
];

export async function backfillInstitutes({ db }: AppContext) {
    for (const { slug, shortName, name, groupSlugs } of INSTITUTES) {
        await db
            .insert(schema.institute)
            .values({ slug, shortName, name })
            .onConflictDoNothing({ target: schema.institute.slug });

        const inserted = await db.query.institute.findFirst({
            where: { slug },
        });
        if (!inserted) continue;

        await db
            .update(schema.group)
            .set({ instituteId: inserted.id })
            .where(
                and(
                    inArray(schema.group.slug, groupSlugs),
                    isNull(schema.group.instituteId),
                ),
            );
    }
}

export async function syncBoardPositions({ db }: AppContext) {
    const board = await db.query.group.findFirst({
        where: { slug: BOARD_GROUP_SLUG },
    });
    if (!board) return;

    const boardPositions: {
        name: string;
        description: string;
        permissions: string[];
    }[] = [
        {
            name: "Leder",
            description: "Il Presidente, leder styret og Leonardo",
            permissions: ROLE_ADMIN_PERMISSIONS,
        },
        {
            name: "Nestleder og økonomiansvarlig",
            description: "Il Vice Presidente, styrer økonomien",
            permissions: [
                ...ROLE_ADMIN_PERMISSIONS,
                "events:payments:view",
                "events:payments:refund",
                "applications:expense:view",
                "applications:expense:manage",
                "applications:support:view",
                "applications:support:manage",
            ],
        },
        {
            name: "Bedriftssjef",
            description:
                "L'Affari, leder Bedkom og har kontakten med bedrifter",
            permissions: ["company-contact"],
        },
        {
            name: "Arrangementssjef",
            description:
                "Il Evento Guida, leder Arrkom og kan refundere arrangementsbetalinger",
            permissions: ["events:payments:view", "events:payments:refund"],
        },
        {
            name: "Hussjef",
            description: "Il Vernissageur, festsjef og leder Festkom",
            permissions: [],
        },
        {
            name: "Mediesjef",
            description: "Responsabile Publicitario, leder Medda",
            permissions: [],
        },
        {
            name: "Redaktør",
            description: "Dirrettore Artistico, leder Redda og TheSign",
            permissions: [],
        },
        {
            name: "Websjef",
            description:
                "Il direttore technologico, leder Webba, full systemtilgang (root)",
            permissions: ["root"],
        },
        {
            name: "Faddersjef",
            description: "Il Prima, leder Fadderkom",
            permissions: [],
        },
    ];

    for (const position of boardPositions) {
        const existing = await db.query.groupPosition.findFirst({
            where: { groupSlug: BOARD_GROUP_SLUG, name: position.name },
        });
        if (existing) {
            const current = new Set(existing.permissions ?? []);
            const missing = position.permissions.filter((p) => !current.has(p));
            if (missing.length > 0) {
                await db
                    .update(schema.groupPosition)
                    .set({
                        permissions: [
                            ...(existing.permissions ?? []),
                            ...missing,
                        ],
                    })
                    .where(eq(schema.groupPosition.id, existing.id));
            }
            continue;
        }

        await db.insert(schema.groupPosition).values({
            groupSlug: BOARD_GROUP_SLUG,
            name: position.name,
            description: position.description,
            permissions: position.permissions,
            scope: "global",
        });
    }
}

export default async ({ db }: AppContext) => {
    const groups: {
        name: string;
        slug: string;
        type: string;
        description: string | null;
        contactEmail: string | null;
    }[] = [
        {
            name: "Styret",
            slug: "styret",
            type: "BOARD",
            description:
                "Styret har ansvaret for den daglige driften av Leonardo og består av ni verv.",
            contactEmail: "ilpresidente@industrielldesign.no",
        },
        {
            name: "Arrkom",
            slug: "arrkom",
            type: "COMMITTEE",
            description:
                "Arrangementskomiteen lager arrangementer som Åretur, festivaler og turer.",
            contactEmail: "arrangement@industrielldesign.no",
        },
        {
            name: "Bedkom",
            slug: "bedkom",
            type: "COMMITTEE",
            description:
                "Bedriftskomiteen arrangerer bedriftspresentasjoner og workshops, nesten hver uke.",
            contactEmail: "bedriftskontakt@industrielldesign.no",
        },
        {
            name: "Fadderkom",
            slug: "fadderkom",
            type: "COMMITTEE",
            description: "Fadderkomiteen planlegger og gjennomfører fadderuka.",
            contactEmail: "faddersjef@industrielldesign.no",
        },
        {
            name: "Festkom",
            slug: "festkom",
            type: "COMMITTEE",
            description: "Festkomiteen arrangerer fester for Leonardo.",
            contactEmail: "hussjef@industrielldesign.no",
        },
        {
            name: "IPDkom",
            slug: "ipdkom",
            type: "COMMITTEE",
            description:
                "IPDkom arrangerer fester og arrangementer for hele IPD.",
            contactEmail: null,
        },
        {
            name: "Medda",
            slug: "medda",
            type: "COMMITTEE",
            description:
                "Mediekomiteen tar bilder, lager innhold og står for markedsføringen av Leonardo.",
            contactEmail: "markedsforing@industrielldesign.no",
        },
        {
            name: "Redda",
            slug: "redda",
            type: "COMMITTEE",
            description: "Redaksjonen lager linjeforeningsbladet TheSign.",
            contactEmail: "thesign@industrielldesign.no",
        },
        {
            name: "Webba",
            slug: "webba",
            type: "COMMITTEE",
            description:
                "Webkomiteen utvikler og drifter nettsiden til Leonardo.",
            contactEmail: "websjef@industrielldesign.no",
        },
        {
            name: "Kioskkom",
            slug: "kioskkom",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "Skibolikomité",
            slug: "skibolikomite",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "Helgetobias-kom",
            slug: "helgetobias-kom",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "Skiboli Swingers",
            slug: "skiboli-swingers",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "Estestrikk",
            slug: "estestrikk",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "Il Tempo Gigante",
            slug: "il-tempo-gigante",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "SKARP",
            slug: "skarp",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
        {
            name: "LeoFK",
            slug: "leofk",
            type: "INTERESTGROUP",
            description: null,
            contactEmail: null,
        },
    ];

    for (const group of groups) {
        const exists = await db
            .select()
            .from(schema.group)
            .where(eq(schema.group.slug, group.slug))
            .limit(1);
        if (!exists.length) {
            const newGroup: InferInsertModel<DbSchema["group"]> = {
                name: group.name,
                slug: group.slug,
                description: group.description,
                finesActivated: false,
                finesInfo: "",
                type: group.type,
                contactEmail: group.contactEmail,
                logoUrl: null,
                finesAdminId: null,
            };

            await db.insert(schema.group).values(newGroup);
        }
    }

    await db.insert(schema.studyProgram).values([
        {
            displayName: "Dataingeniør",
            feideCode: "BIDATA",
            slug: "dataingenir",
            type: "bachelor",
        },
        {
            displayName: "Digital Forretningsutvikling",
            feideCode: "ITBAITBEDR",
            slug: "digital-forretningsutvikling",
            type: "bachelor",
        },
        {
            displayName: "Digital Infrastruktur og Cybersikkerhet",
            feideCode: "BDIGSEC",
            slug: "digital-infrastruktur-og-cybersikkerhet",
            type: "bachelor",
        },
        {
            displayName: "Digital Samhandling",
            feideCode: "ITMAIKTSA",
            slug: "digital-samhandling",
            type: "master",
        },
        {
            displayName: "Drift",
            feideCode: "ITBAINFODR",
            slug: "drift-studie",
            type: "bachelor",
        },
        {
            displayName: "Informasjonsbehandling",
            feideCode: "ITBAINFO",
            slug: "informasjonsbehandling",
            type: "bachelor",
        },
    ]);
};
