import { schema } from "@leonardo/db";
import type { AppContext } from "~/lib/ctx";

import seedAuth from "./auth";
import seedEvent from "./event";
import seedOrg, {
    backfillGroupData,
    backfillInstitutes,
    syncBoardPositions,
} from "./org";
import seedRbac, { backfillRolePermissions } from "./rbac";
import seedUser from "./user";

async function runBackfills(ctx: AppContext) {
    await backfillRolePermissions(ctx);
    await backfillGroupData(ctx);
    await backfillInstitutes(ctx);
    await syncBoardPositions(ctx);
}

export default async (ctx: AppContext) => {
    const { db } = ctx;

    const studyGroupCount = await db
        .select()
        .from(schema.studyProgram)
        .limit(1)
        .then((rows) => rows.length);

    const firstRun = studyGroupCount === 0;

    if (!firstRun) {
        await runBackfills(ctx);
        console.log(
            "🌱 Database already seeded, ran idempotent backfills only.",
        );
        return;
    }

    await seedRbac(ctx);

    await seedUser(ctx);

    await seedOrg(ctx);

    await seedAuth(ctx);

    await seedEvent(ctx);

    await runBackfills(ctx);

    console.log("🌱 Successfully seeded the database");
};
