import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type { DbRelations } from "@leonardo/db";
import { isFeideCheckCurrent } from "./feide";

export async function sessionUserFields(
    db: NodePgDatabase<DbRelations>,
    userId: string,
) {
    const [row, accounts] = await Promise.all([
        db.query.user.findFirst({
            where: { id: userId },
            columns: { approvalStatus: true },
            with: {
                settings: {
                    with: { allergies: { columns: { allergySlug: true } } },
                },
                studyProgramMemberships: { columns: { feideCheckedAt: true } },
            },
        }),
        db.query.account.findMany({
            where: { userId },
            columns: { providerId: true, passwordSource: true },
        }),
    ]);

    const settings = row?.settings;
    const credential = accounts.find((a) => a.providerId === "credential");
    const programmes = row?.studyProgramMemberships ?? [];
    const feideCheckedAt = programmes
        .map((m) => m.feideCheckedAt)
        .filter((at): at is Date => at != null)
        .reduce<Date | null>(
            (newest, at) => (newest === null || at > newest ? at : newest),
            null,
        );

    return {
        approvalStatus: row?.approvalStatus ?? null,
        isPendingApproval: row?.approvalStatus === "pending",
        passwordState: !credential
            ? ("none" as const)
            : credential.passwordSource === "migrated"
              ? ("placeholder" as const)
              : ("chosen" as const),
        settings: settings
            ? {
                  ...settings,
                  allergies: settings.allergies.map((a) => a.allergySlug),
              }
            : null,
        feideCheckedAt: feideCheckedAt?.toISOString() ?? null,
        needsFeideRefresh:
            accounts.some((a) => a.providerId === "feide") &&
            programmes.length > 0 &&
            !isFeideCheckCurrent(feideCheckedAt),
    };
}
