import { type DbRelations, schema } from "@leonardo/db";
import { and, eq, isNotNull } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";

export async function getUserInstituteIds(
    userId: string,
    db: NodePgDatabase<DbRelations>,
): Promise<Set<number>> {
    const rows = await db
        .select({ instituteId: schema.group.instituteId })
        .from(schema.groupMembership)
        .innerJoin(
            schema.group,
            eq(schema.group.slug, schema.groupMembership.groupSlug),
        )
        .where(
            and(
                eq(schema.groupMembership.userId, userId),
                isNotNull(schema.group.instituteId),
            ),
        );

    return new Set(
        rows
            .map((row) => row.instituteId)
            .filter((id): id is number => id !== null),
    );
}

export function isUserInInstitute(
    restrictedToInstituteId: number | null,
    userInstituteIds: Set<number>,
): boolean {
    if (restrictedToInstituteId === null) return true;
    return userInstituteIds.has(restrictedToInstituteId);
}
