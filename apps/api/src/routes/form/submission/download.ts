import { uniq } from "es-toolkit";
import { HTTPException } from "hono/http-exception";
import { canManageForm, submissionSpotHolders } from "~/lib/form/service";
import { computeClassStanding } from "~/lib/event/priority";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { deriveStudyFromGroups, loadStudyGroupRows } from "~/lib/user/study";
import { requireAuth } from "~/middleware/auth";

export function csvCell(value: string): string {
    const neutralised = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${neutralised.replace(/"/g, '""')}"`;
}

export const downloadSubmissionsRoute = route().get(
    "/:formId/submissions/download",
    describeRoute({
        tags: ["forms"],
        summary: "Download submissions as CSV",
        operationId: "downloadFormSubmissions",
        description:
            "Download all submissions for a form as CSV. Requires permission to manage the form.",
        responses: {
            200: {
                description: "Success - Returns CSV file",
                content: {
                    "text/csv": {},
                },
            },
            403: {
                description: "Forbidden",
            },
            404: {
                description: "Form not found",
            },
        },
    }).build(),
    requireAuth,
    async (c) => {
        const { db, ...ctx } = c.get("ctx");
        const user = c.get("user");
        const formId = c.req.param("formId");

        if (!user) {
            throw new HTTPException(401, {
                message: "Authentication required",
            });
        }

        const form = await db.query.form.findFirst({
            where: { id: formId },
            with: {
                fields: {
                    orderBy: { order: "asc" },
                },
            },
        });

        if (!form) {
            throw new HTTPException(404, {
                message: "Form not found",
            });
        }

        const canManage = await canManageForm({ db, ...ctx }, formId, user.id);

        if (!canManage) {
            throw new HTTPException(403, {
                message:
                    "You do not have permission to download submissions for this form",
            });
        }

        let submissions = await db.query.formSubmission.findMany({
            where: { formId },
            with: {
                user: true,
                answers: {
                    with: {
                        field: true,
                        selectedOptions: {
                            with: {
                                option: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: "desc" },
        });

        const spotHolders = await submissionSpotHolders(db, formId);

        if (spotHolders) {
            submissions = submissions.filter((submission) =>
                spotHolders.has(submission.userId),
            );
        }

        const submitterIds = uniq(submissions.map((s) => s.userId));
        const groupsByUser = await loadStudyGroupRows(
            { db, ...ctx },
            submitterIds,
        );

        const headers = [
            "name",
            "email",
            "study",
            "class_year",
            "alumni",
            ...form.fields.map((field) => field.title),
        ];

        const rows = submissions.map((submission) => {
            const studyRows = groupsByUser.get(submission.userId) ?? [];
            const study = deriveStudyFromGroups(studyRows);
            const standing = computeClassStanding(studyRows);

            const row: string[] = [
                submission.user.name,
                submission.user.email,
                study.studyProgram ?? "",
                standing.classYear === null ? "" : String(standing.classYear),
                standing.isAlumni ? "ja" : "",
            ];

            for (const field of form.fields) {
                const answer = submission.answers.find(
                    (a) => a.fieldId === field.id,
                );
                if (!answer) {
                    row.push("");
                    continue;
                }

                if (answer.answerText) {
                    row.push(answer.answerText.replace(/\n/g, " "));
                } else if (answer.selectedOptions.length > 0) {
                    row.push(
                        answer.selectedOptions
                            .map((so) => so.option.title)
                            .join(", "),
                    );
                } else {
                    row.push("");
                }
            }

            return row;
        });

        const csvContent = [
            headers.map(csvCell).join(","),
            ...rows.map((row) => row.map(csvCell).join(",")),
        ].join("\n");

        return new Response(csvContent, {
            headers: {
                "Content-Type": "text/csv",
                "Content-Disposition": `attachment; filename="form_${formId}_submissions.csv"`,
            },
        });
    },
);
