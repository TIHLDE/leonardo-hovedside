import { hasPermission, hasScopedPermission } from "@leonardo/auth/rbac";
import type { DbRelations } from "@leonardo/db";
import { schema } from "@leonardo/db";
import { and, count, eq, inArray } from "drizzle-orm";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { HTTPException } from "hono/http-exception";
import { HTTPAppException } from "~/lib/errors";
import {
    DEFAULT_STATUSES,
    EVENT_ARRANGER_PERMISSIONS,
} from "~/lib/event/access";
import type {
    CreateAnswerInput,
    CreateFieldInput,
    UpdateFieldInput,
} from "~/routes/form/schema";
import {
    DuplicateSubmissionException,
    EventFormAttendanceRequiredException,
    EventRegistrationClosedException,
    FormNotOpenForSubmissionException,
    GroupFormOnlyForMembersException,
} from "./exceptions";

type Database = NodePgDatabase<DbRelations>;

type DbCtx = { db: Database };

export function isGroupFormOpen(
    groupForm: Pick<
        typeof schema.formGroupForm.$inferSelect,
        "isOpenForSubmissions" | "opensAt" | "closesAt"
    >,
    now: Date = new Date(),
): boolean {
    if (!groupForm.isOpenForSubmissions) return false;
    if (groupForm.opensAt && groupForm.opensAt.getTime() > now.getTime()) {
        return false;
    }
    return !groupForm.closesAt || groupForm.closesAt.getTime() > now.getTime();
}

export function resolveScheduledOpenState(
    input: {
        isOpenForSubmissions: boolean | undefined;
        opensAt: Date | null | undefined;
        closesAt: Date | null | undefined;
    },
    stored?: { opensAt: Date | null; closesAt: Date | null },
    now: Date = new Date(),
): {
    isOpenForSubmissions: boolean | undefined;
    opensAt: Date | null | undefined;
    closesAt: Date | null | undefined;
} {
    if (input.opensAt || input.closesAt) {
        return {
            isOpenForSubmissions: true,
            opensAt: input.opensAt,
            closesAt: input.closesAt,
        };
    }

    if (input.isOpenForSubmissions === false) {
        return {
            isOpenForSubmissions: false,
            opensAt: null,
            closesAt: null,
        };
    }

    if (
        input.isOpenForSubmissions === true &&
        input.closesAt === undefined &&
        stored?.closesAt &&
        stored.closesAt.getTime() <= now.getTime()
    ) {
        return {
            isOpenForSubmissions: true,
            opensAt: input.opensAt,
            closesAt: null,
        };
    }

    return input;
}

export function effectiveSchedule(
    resolved: {
        opensAt: Date | null | undefined;
        closesAt: Date | null | undefined;
    },
    stored?: { opensAt: Date | null; closesAt: Date | null },
): { opensAt: Date | null; closesAt: Date | null } {
    return {
        opensAt:
            resolved.opensAt === undefined
                ? (stored?.opensAt ?? null)
                : resolved.opensAt,
        closesAt:
            resolved.closesAt === undefined
                ? (stored?.closesAt ?? null)
                : resolved.closesAt,
    };
}

export async function userHasSubmitted(
    db: Database,
    formId: string,
    userId: string,
): Promise<boolean> {
    const submission = await db.query.formSubmission.findFirst({
        where: { formId, userId },
    });
    return !!submission;
}

export async function getFormWithDetails(db: Database, formId: string) {
    return await db.query.form.findFirst({
        where: { id: formId },
        with: {
            fields: {
                orderBy: { order: "asc" },
                with: {
                    options: {
                        orderBy: { order: "asc" },
                    },
                },
            },
        },
    });
}

export async function getEventFormWithDetails(
    db: Database,
    eventId: string,
    type: "survey" | "evaluation",
) {
    return await db.query.formEventForm.findFirst({
        where: { eventId, type },
        with: {
            form: {
                with: {
                    fields: {
                        orderBy: { order: "asc" },
                        with: {
                            options: {
                                orderBy: { order: "asc" },
                            },
                        },
                    },
                },
            },
        },
    });
}

export async function getGroupFormWithDetails(
    db: Database,
    groupSlug: string,
    formId: string,
) {
    return await db.query.formGroupForm.findFirst({
        where: { groupSlug, formId },
        with: {
            form: {
                with: {
                    fields: {
                        orderBy: { order: "asc" },
                        with: {
                            options: {
                                orderBy: { order: "asc" },
                            },
                        },
                    },
                },
            },
        },
    });
}

export async function createFieldsAndOptions(
    db: Database,
    formId: string,
    fields: CreateFieldInput[],
) {
    for (const fieldData of fields) {
        const [field] = await db
            .insert(schema.formField)
            .values({
                formId,
                title: fieldData.title,
                type: fieldData.type,
                required: fieldData.required,
                order: fieldData.order,
            })
            .returning({ id: schema.formField.id });

        if (!field) {
            throw new HTTPException(500, {
                message: "Failed to create field",
            });
        }

        if (
            fieldData.options &&
            (fieldData.type === "multiple_select" ||
                fieldData.type === "single_select")
        ) {
            for (const optionData of fieldData.options) {
                await db.insert(schema.formOption).values({
                    fieldId: field.id,
                    title: optionData.title,
                    order: optionData.order,
                });
            }
        }
    }
}

export async function findDestructiveFieldChanges(
    db: Database,
    formId: string,
    fields: UpdateFieldInput[],
): Promise<string[]> {
    const existingFields = await db.query.formField.findMany({
        where: { formId },
        with: { options: true },
    });

    if (existingFields.length === 0) return [];

    const answeredFieldIds = new Set(
        (
            await db
                .selectDistinct({ fieldId: schema.formAnswer.fieldId })
                .from(schema.formAnswer)
                .where(
                    inArray(
                        schema.formAnswer.fieldId,
                        existingFields.map((field) => field.id),
                    ),
                )
        )
            .map((row) => row.fieldId)
            .filter((id): id is string => id !== null),
    );

    const existingOptionIds = existingFields.flatMap((field) =>
        field.options.map((option) => option.id),
    );

    const answeredOptionIds = new Set(
        existingOptionIds.length === 0
            ? []
            : (
                  await db
                      .selectDistinct({
                          optionId: schema.formAnswerOption.optionId,
                      })
                      .from(schema.formAnswerOption)
                      .where(
                          inArray(
                              schema.formAnswerOption.optionId,
                              existingOptionIds,
                          ),
                      )
              ).map((row) => row.optionId),
    );

    const ownFieldIds = new Set(existingFields.map((field) => field.id));
    const keptFields = new Map(
        fields
            .filter((field) => field.id && ownFieldIds.has(field.id))
            .map((field) => [field.id as string, field]),
    );

    const problems: string[] = [];

    for (const existing of existingFields) {
        const kept = keptFields.get(existing.id);

        if (!kept) {
            if (answeredFieldIds.has(existing.id)) {
                problems.push(
                    `spørsmålet «${existing.title}» er fjernet, og noen har svart på det`,
                );
            }
            continue;
        }

        if (kept.type !== existing.type && answeredFieldIds.has(existing.id)) {
            problems.push(
                `spørsmålet «${existing.title}» har byttet type, og noen har svart på det`,
            );
            continue;
        }

        const keptOptionIds = new Set(
            (kept.options ?? [])
                .map((option) => option.id)
                .filter((id): id is string => id !== undefined),
        );

        for (const option of existing.options) {
            if (
                !keptOptionIds.has(option.id) &&
                answeredOptionIds.has(option.id)
            ) {
                problems.push(
                    `alternativet «${option.title}» i «${existing.title}» er fjernet, og noen har valgt det`,
                );
            }
        }
    }

    return problems;
}

export async function updateFieldsAndOptions(
    db: Database,
    formId: string,
    fields: UpdateFieldInput[],
) {
    const existingFields = await db.query.formField.findMany({
        where: { formId },
        with: {
            options: true,
        },
    });

    const existingFieldIds = new Set(existingFields.map((f) => f.id));

    const updatedFieldIds = fields
        .filter((f) => f.id)
        .map((f) => f.id as string);

    const fieldsToDelete = existingFields.filter(
        (f) => !updatedFieldIds.includes(f.id),
    );
    if (fieldsToDelete.length > 0) {
        await db.delete(schema.formField).where(
            inArray(
                schema.formField.id,
                fieldsToDelete.map((f) => f.id),
            ),
        );
    }

    for (const fieldData of fields) {
        if (fieldData.id && existingFieldIds.has(fieldData.id)) {
            await db
                .update(schema.formField)
                .set({
                    title: fieldData.title,
                    type: fieldData.type,
                    required: fieldData.required,
                    order: fieldData.order,
                })
                .where(eq(schema.formField.id, fieldData.id));

            if (
                fieldData.options &&
                (fieldData.type === "multiple_select" ||
                    fieldData.type === "single_select")
            ) {
                const existingOptions = await db.query.formOption.findMany({
                    where: { fieldId: fieldData.id },
                });

                const updatedOptionIds = fieldData.options
                    .filter((o) => o.id)
                    .map((o) => o.id as string);

                const optionsToDelete = existingOptions.filter(
                    (o) => !updatedOptionIds.includes(o.id),
                );
                if (optionsToDelete.length > 0) {
                    await db.delete(schema.formOption).where(
                        inArray(
                            schema.formOption.id,
                            optionsToDelete.map((o) => o.id),
                        ),
                    );
                }

                const existingOptionIds = new Set(
                    existingOptions.map((o) => o.id),
                );

                for (const optionData of fieldData.options) {
                    if (optionData.id && existingOptionIds.has(optionData.id)) {
                        await db
                            .update(schema.formOption)
                            .set({
                                title: optionData.title,
                                order: optionData.order,
                            })
                            .where(eq(schema.formOption.id, optionData.id));
                    } else {
                        await db.insert(schema.formOption).values({
                            fieldId: fieldData.id,
                            title: optionData.title,
                            order: optionData.order,
                        });
                    }
                }
            } else {
                await db
                    .delete(schema.formOption)
                    .where(eq(schema.formOption.fieldId, fieldData.id));
            }
        } else {
            const [field] = await db
                .insert(schema.formField)
                .values({
                    formId,
                    title: fieldData.title,
                    type: fieldData.type,
                    required: fieldData.required,
                    order: fieldData.order,
                })
                .returning({ id: schema.formField.id });

            if (!field) {
                throw new HTTPException(500, {
                    message: "Failed to create field",
                });
            }

            if (
                fieldData.options &&
                (fieldData.type === "multiple_select" ||
                    fieldData.type === "single_select")
            ) {
                for (const optionData of fieldData.options) {
                    await db.insert(schema.formOption).values({
                        fieldId: field.id,
                        title: optionData.title,
                        order: optionData.order,
                    });
                }
            }
        }
    }
}

export async function validateAndCreateSubmission(
    db: Database,
    formId: string,
    userId: string,
    answers: CreateAnswerInput[],
    options?: {
        eventId?: string;
        groupSlug?: string;
    },
): Promise<string> {
    const existingSubmission = await db.query.formSubmission.findFirst({
        where: { formId, userId },
    });

    if (options?.eventId) {
        const eventForm = await db.query.formEventForm.findFirst({
            where: { formId },
        });

        if (eventForm) {
            if (eventForm.type === "evaluation") {
                const registration = await db.query.eventRegistration.findFirst(
                    {
                        where: {
                            eventId: options.eventId,
                            userId,
                            status: "attended",
                        },
                    },
                );

                if (!registration) {
                    throw new EventFormAttendanceRequiredException();
                }
            }

            const event = await db.query.event.findFirst({
                where: { id: options.eventId },
            });

            if (event?.isRegistrationClosed && existingSubmission) {
                throw new EventRegistrationClosedException();
            }

            if (existingSubmission && !event?.isRegistrationClosed) {
                await db
                    .delete(schema.formSubmission)
                    .where(eq(schema.formSubmission.id, existingSubmission.id));
            }
        }
    }

    if (options?.groupSlug) {
        const groupForm = await db.query.formGroupForm.findFirst({
            where: { formId, groupSlug: options.groupSlug },
        });

        if (groupForm) {
            const group = await db.query.group.findFirst({
                where: { slug: options.groupSlug },
                columns: { archivedAt: true },
            });

            if (!isGroupFormOpen(groupForm) || group?.archivedAt) {
                throw new FormNotOpenForSubmissionException();
            }

            if (groupForm.onlyForGroupMembers) {
                const membership = await db.query.groupMembership.findFirst({
                    where: { groupSlug: options.groupSlug, userId },
                });

                if (!membership) {
                    throw new GroupFormOnlyForMembersException();
                }
            }

            if (existingSubmission && !groupForm.canSubmitMultiple) {
                throw new DuplicateSubmissionException();
            }
        }
    }

    if (!options?.eventId && !options?.groupSlug && existingSubmission) {
        throw new DuplicateSubmissionException();
    }

    await assertAnswersBelongToForm(db, formId, answers);

    const [submission] = await db
        .insert(schema.formSubmission)
        .values({
            formId,
            userId,
        })
        .returning({ id: schema.formSubmission.id });

    if (!submission) {
        throw new HTTPException(500, {
            message: "Failed to create submission",
        });
    }

    await createAnswers(db, submission.id, answers);

    return submission.id;
}

async function assertAnswersBelongToForm(
    db: Database,
    formId: string,
    answers: CreateAnswerInput[],
) {
    const fields = await db
        .select({ id: schema.formField.id })
        .from(schema.formField)
        .where(eq(schema.formField.formId, formId));
    const fieldIds = new Set(fields.map((field) => field.id));

    const options =
        fields.length === 0
            ? []
            : await db
                  .select({
                      id: schema.formOption.id,
                      fieldId: schema.formOption.fieldId,
                  })
                  .from(schema.formOption)
                  .where(inArray(schema.formOption.fieldId, [...fieldIds]));
    const optionField = new Map(
        options.map((option) => [option.id, option.fieldId]),
    );

    for (const answer of answers) {
        if (!fieldIds.has(answer.field.id)) {
            throw HTTPAppException.BadRequest(
                "Svaret hører ikke til et felt i dette skjemaet.",
            );
        }
        for (const option of answer.selected_options ?? []) {
            if (optionField.get(option.id) !== answer.field.id) {
                throw HTTPAppException.BadRequest(
                    "Svaret har et valg som ikke hører til feltet.",
                );
            }
        }
    }
}

async function createAnswers(
    db: Database,
    submissionId: string,
    answers: CreateAnswerInput[],
) {
    for (const answerData of answers) {
        const [answer] = await db
            .insert(schema.formAnswer)
            .values({
                submissionId,
                fieldId: answerData.field.id,
                answerText: answerData.answer_text || null,
            })
            .returning({ id: schema.formAnswer.id });

        if (!answer) {
            throw new HTTPException(500, {
                message: "Failed to create answer",
            });
        }

        if (
            answerData.selected_options &&
            answerData.selected_options.length > 0
        ) {
            for (const option of answerData.selected_options) {
                await db.insert(schema.formAnswerOption).values({
                    answerId: answer.id,
                    optionId: option.id,
                });
            }
        }
    }
}

export async function submissionSpotHolders(
    db: Database,
    formId: string,
): Promise<Set<string> | null> {
    const eventForm = await db.query.formEventForm.findFirst({
        where: { formId },
    });

    if (!eventForm) return null;

    const registrations = await db
        .select({ userId: schema.eventRegistration.userId })
        .from(schema.eventRegistration)
        .where(
            and(
                eq(schema.eventRegistration.eventId, eventForm.eventId),
                inArray(schema.eventRegistration.status, [...DEFAULT_STATUSES]),
            ),
        );

    return new Set(registrations.map((registration) => registration.userId));
}

export async function calculateFormStatistics(db: Database, formId: string) {
    const form = await getFormWithDetails(db, formId);

    if (!form) {
        throw new HTTPException(404, { message: "Form not found" });
    }

    const spotHolders = await submissionSpotHolders(db, formId);
    const countsHere = spotHolders
        ? and(
              eq(schema.formSubmission.formId, formId),
              inArray(schema.formSubmission.userId, [...spotHolders]),
          )
        : eq(schema.formSubmission.formId, formId);

    const [submissionCount] = await db
        .select({ count: count() })
        .from(schema.formSubmission)
        .where(countsHere);

    const totalSubmissions = submissionCount?.count || 0;

    const statistics = await Promise.all(
        form.fields
            .filter(
                (field) =>
                    field.type === "multiple_select" ||
                    field.type === "single_select",
            )
            .map(async (field) => {
                const optionsWithStats = await Promise.all(
                    field.options.map(async (option) => {
                        const [result] = await db
                            .select({ count: count() })
                            .from(schema.formAnswerOption)
                            .innerJoin(
                                schema.formAnswer,
                                eq(
                                    schema.formAnswerOption.answerId,
                                    schema.formAnswer.id,
                                ),
                            )
                            .innerJoin(
                                schema.formSubmission,
                                eq(
                                    schema.formAnswer.submissionId,
                                    schema.formSubmission.id,
                                ),
                            )
                            .where(
                                and(
                                    eq(
                                        schema.formAnswerOption.optionId,
                                        option.id,
                                    ),
                                    countsHere,
                                ),
                            );

                        const answerAmount = result?.count || 0;
                        const answerPercentage =
                            totalSubmissions > 0
                                ? Number(
                                      (
                                          (answerAmount / totalSubmissions) *
                                          100
                                      ).toFixed(2),
                                  )
                                : 0;

                        return {
                            id: option.id,
                            title: option.title,
                            answer_amount: answerAmount,
                            answer_percentage: answerPercentage,
                        };
                    }),
                );

                return {
                    id: field.id,
                    title: field.title,
                    type: field.type,
                    required: field.required,
                    options: optionsWithStats,
                };
            }),
    );

    return {
        id: form.id,
        title: form.title,
        statistics,
    };
}

export async function canManageForm(
    ctx: DbCtx,
    formId: string,
    userId: string,
): Promise<boolean> {
    const { db } = ctx;

    const owner = await formOwner(db, formId);
    const ownerGroupSlug = owner.groupSlug;

    if (owner.isEventForm) {
        const arrangesTheEvent = ownerGroupSlug
            ? await hasScopedPermission(
                  ctx,
                  userId,
                  [...EVENT_ARRANGER_PERMISSIONS],
                  `group:${ownerGroupSlug}`,
              )
            : await hasPermission(ctx, userId, [...EVENT_ARRANGER_PERMISSIONS]);

        if (arrangesTheEvent) {
            return true;
        }
    }

    if (!ownerGroupSlug) {
        return await hasPermission(ctx, userId, "forms:manage");
    }

    if (
        await hasScopedPermission(
            ctx,
            userId,
            ["forms:manage", "forms:update"],
            `group:${ownerGroupSlug}`,
        )
    ) {
        return true;
    }

    const membership = await db.query.groupMembership.findFirst({
        where: { groupSlug: ownerGroupSlug, userId, role: "leader" },
    });

    return !!membership;
}

async function formOwner(
    db: Database,
    formId: string,
): Promise<{ isEventForm: boolean; groupSlug: string | null }> {
    const eventForm = await db.query.formEventForm.findFirst({
        where: { formId },
        with: { event: true },
    });

    if (eventForm) {
        return {
            isEventForm: true,
            groupSlug: eventForm.event.organizerGroupSlug ?? null,
        };
    }

    const groupForm = await db.query.formGroupForm.findFirst({
        where: { formId },
    });

    return { isEventForm: false, groupSlug: groupForm?.groupSlug ?? null };
}
