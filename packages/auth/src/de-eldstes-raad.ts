import { and, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { DbRelations } from "@leonardo/db";
import {
    group,
    groupMembership,
    groupMembershipHistory,
} from "@leonardo/db/schema";

export const DE_ELDSTES_RAAD_SLUG = "de-eldstes-raad";

const BOARD_GROUP_SLUG = "styret";

const FORVALTNING_GROUP_SLUG = "forvaltningsgruppen";

export async function syncDeEldstesRaad(
    db: NodePgDatabase<DbRelations>,
    userId: string,
): Promise<void> {
    const [current, past] = await Promise.all([
        db
            .select({
                groupSlug: groupMembership.groupSlug,
                role: groupMembership.role,
            })
            .from(groupMembership)
            .where(
                and(
                    eq(groupMembership.userId, userId),
                    inArray(groupMembership.groupSlug, [
                        BOARD_GROUP_SLUG,
                        FORVALTNING_GROUP_SLUG,
                    ]),
                ),
            ),
        db
            .select({
                groupSlug: groupMembershipHistory.groupSlug,
                role: groupMembershipHistory.role,
            })
            .from(groupMembershipHistory)
            .where(
                and(
                    eq(groupMembershipHistory.userId, userId),
                    inArray(groupMembershipHistory.groupSlug, [
                        BOARD_GROUP_SLUG,
                        FORVALTNING_GROUP_SLUG,
                        DE_ELDSTES_RAAD_SLUG,
                    ]),
                ),
            ),
    ]);

    if (past.some((stint) => stint.groupSlug === DE_ELDSTES_RAAD_SLUG)) return;

    const seats = [...current, ...past];

    const qualifies = seats.some(
        (seat) =>
            seat.groupSlug === BOARD_GROUP_SLUG ||
            (seat.groupSlug === FORVALTNING_GROUP_SLUG &&
                seat.role === "leader"),
    );

    if (!qualifies) return;

    const [target] = await db
        .select({ slug: group.slug })
        .from(group)
        .where(eq(group.slug, DE_ELDSTES_RAAD_SLUG))
        .limit(1);

    if (!target) return;

    await db
        .insert(groupMembership)
        .values({
            userId,
            groupSlug: DE_ELDSTES_RAAD_SLUG,
            role: "member",
        })
        .onConflictDoNothing();
}
