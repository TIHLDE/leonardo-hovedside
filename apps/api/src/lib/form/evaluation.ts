import { schema } from "@leonardo/db";
import { and, desc, eq, gte, isNull } from "drizzle-orm";
import type { AppContext } from "../ctx";

export const EVALUATION_BLOCK_DAYS = 30;

export type UnansweredEvaluation = {
    formId: string;
    formTitle: string;
    eventId: string;
    eventTitle: string;
    eventEndTime: string;
};

export async function getUnansweredEvaluations(
    ctx: Pick<AppContext, "db">,
    userId: string,
): Promise<UnansweredEvaluation[]> {
    const cutoff = new Date(
        Date.now() - EVALUATION_BLOCK_DAYS * 24 * 60 * 60 * 1000,
    );

    const rows = await ctx.db
        .select({
            formId: schema.form.id,
            formTitle: schema.form.title,
            eventId: schema.event.id,
            eventTitle: schema.event.title,
            eventEndTime: schema.event.end,
        })
        .from(schema.eventRegistration)
        .innerJoin(
            schema.formEventForm,
            eq(schema.formEventForm.eventId, schema.eventRegistration.eventId),
        )
        .innerJoin(schema.form, eq(schema.form.id, schema.formEventForm.formId))
        .innerJoin(
            schema.event,
            eq(schema.event.id, schema.eventRegistration.eventId),
        )
        .leftJoin(
            schema.formSubmission,
            and(
                eq(schema.formSubmission.formId, schema.formEventForm.formId),
                eq(schema.formSubmission.userId, userId),
            ),
        )
        .where(
            and(
                eq(schema.eventRegistration.userId, userId),
                eq(schema.eventRegistration.status, "attended"),
                eq(schema.formEventForm.type, "evaluation"),
                gte(schema.event.end, cutoff),
                isNull(schema.formSubmission.id),
            ),
        )
        .orderBy(desc(schema.event.end));

    return rows.map((row) => ({
        ...row,
        eventEndTime: row.eventEndTime.toISOString(),
    }));
}
