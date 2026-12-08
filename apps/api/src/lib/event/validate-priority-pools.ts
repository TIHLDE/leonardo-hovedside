import {
    MASTER_CLASS_OFFSET,
    isMasterStudySlug,
} from "@leonardo/auth/academic-year";
import type { DbRelations } from "@leonardo/db";
import { schema } from "@leonardo/db";
import { uniq } from "es-toolkit";
import { inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { HTTPException } from "hono/http-exception";

const SELECTABLE_GROUP_TYPES = new Set([
    "STUDY",
    "COMMITTEE",
    "SUBGROUP",
    "BOARD",
    "ASSOCIATION",
    "SPORTSTEAM",
]);

const INTEREST_GROUP_TYPE = "INTERESTGROUP";

type PoolInput = { groupSlug: string | null; classYear: number | null };

export async function validatePriorityPools(
    db: NodePgDatabase<DbRelations>,
    pools: PoolInput[] | null | undefined,
    organizerGroupSlug: string | null,
): Promise<void> {
    if (!pools?.length) return;

    const slugs = uniq(
        pools
            .map((pool) => pool.groupSlug)
            .filter((slug): slug is string => slug !== null),
    );

    const groups = slugs.length
        ? await db
              .select({
                  slug: schema.group.slug,
                  type: schema.group.type,
                  archivedAt: schema.group.archivedAt,
              })
              .from(schema.group)
              .where(inArray(schema.group.slug, slugs))
        : [];

    const archivedSlugs = new Set(
        groups.filter((group) => group.archivedAt).map((group) => group.slug),
    );

    const typeBySlug = new Map(
        groups.map((group) => [group.slug, group.type.toUpperCase()]),
    );

    const reject = (message: string): never => {
        throw new HTTPException(400, { message });
    };

    for (const pool of pools) {
        if (pool.groupSlug === null) {
            if (
                pool.classYear !== null &&
                pool.classYear > MASTER_CLASS_OFFSET
            ) {
                reject(
                    `Class level ${pool.classYear} must be combined with a master study programme`,
                );
            }
            continue;
        }

        const type = typeBySlug.get(pool.groupSlug);

        if (type === undefined) {
            reject(`Group with slug "${pool.groupSlug}" does not exist`);
            continue;
        }

        if (archivedSlugs.has(pool.groupSlug)) {
            reject(
                `Group "${pool.groupSlug}" is archived and cannot be prioritized`,
            );
        }

        if (type === INTEREST_GROUP_TYPE) {
            if (pool.groupSlug !== organizerGroupSlug) {
                reject(
                    `Interest group "${pool.groupSlug}" can only be prioritized on its own events`,
                );
            }

            if (pool.classYear !== null) {
                reject(
                    `Interest group "${pool.groupSlug}" cannot be combined with a class level`,
                );
            }

            continue;
        }

        if (!SELECTABLE_GROUP_TYPES.has(type)) {
            reject(
                `Group "${pool.groupSlug}" cannot be used as a priority pool`,
            );
            continue;
        }

        const isMaster = type === "STUDY" && isMasterStudySlug(pool.groupSlug);

        if (isMaster) {
            if (
                pool.classYear === null ||
                pool.classYear <= MASTER_CLASS_OFFSET
            ) {
                reject(
                    `Study programme "${pool.groupSlug}" must be combined with class level 4 or 5`,
                );
            }
            continue;
        }

        if (pool.classYear !== null && type !== "STUDY") {
            reject(
                `Group "${pool.groupSlug}" cannot be combined with a class level`,
            );
        }

        if (pool.classYear !== null && pool.classYear > MASTER_CLASS_OFFSET) {
            reject(
                `Study programme "${pool.groupSlug}" only runs to class level ${MASTER_CLASS_OFFSET}`,
            );
        }
    }
}
