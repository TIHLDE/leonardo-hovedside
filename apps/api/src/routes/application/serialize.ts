import {
    applicationBudgetTypeLabels,
    applicationCaseTypeLabels,
    applicationStatusLabels,
    applicationTypeLabels,
    formatApplicationDate,
    formatNok,
} from "~/lib/application/labels";
import type { ApplicationWithDetails } from "~/lib/application/types";

function buildTitle(application: ApplicationWithDetails): string {
    if (application.boardCase) return application.boardCase.caseName;
    if (application.companyContact) return application.companyContact.company;
    if (application.expense) {
        return `${application.expense.group.name} – ${formatNok(application.expense.amountNok)}`;
    }
    if (application.support) {
        return `${application.support.group.name} – ${formatNok(application.support.totalAmountNok)}`;
    }
    return applicationTypeLabels[application.type];
}

function amountOf(application: ApplicationWithDetails): number | null {
    return (
        application.expense?.amountNok ??
        application.support?.totalAmountNok ??
        null
    );
}

function groupNameOf(application: ApplicationWithDetails): string | null {
    return (
        application.expense?.group.name ??
        application.support?.group.name ??
        null
    );
}

export function serializeApplicationSummary(
    application: ApplicationWithDetails,
) {
    return {
        id: application.id,
        type: application.type,
        typeLabel: applicationTypeLabels[application.type],
        status: application.status,
        statusLabel: applicationStatusLabels[application.status],
        title: buildTitle(application),
        contactName: application.contactName,
        contactEmail: application.contactEmail,
        submittedById: application.submittedById,
        submittedByName: application.submittedBy?.name ?? null,
        amountNok: amountOf(application),
        groupName: groupNameOf(application),
        hasPdf: application.pdfAssetKey !== null,
        handledByName: application.handledBy?.name ?? null,
        handledAt: application.handledAt?.toISOString() ?? null,
        createdAt: application.createdAt.toISOString(),
        updatedAt: application.updatedAt.toISOString(),
    };
}

export function serializeApplicationDetail(
    application: ApplicationWithDetails,
    includeInternal: boolean,
) {
    return {
        ...serializeApplicationSummary(application),
        signature: application.signature,
        ...(includeInternal
            ? { internalComment: application.internalComment }
            : {}),
        attachments: application.attachments
            .slice()
            .sort((a, b) => a.sortOrder - b.sortOrder)
            .map((attachment) => ({
                id: attachment.id,
                assetKey: attachment.assetKey,
                kind: attachment.kind,
                sortOrder: attachment.sortOrder,
            })),
        expense: application.expense
            ? {
                  ccEmail: application.expense.ccEmail,
                  amountNok: application.expense.amountNok,
                  expenseDate: application.expense.expenseDate,
                  budgetType: application.expense.budgetType,
                  budgetTypeLabel:
                      applicationBudgetTypeLabels[
                          application.expense.budgetType
                      ],
                  description: application.expense.description,
                  accountNumber: application.expense.accountNumber,
                  group: application.expense.group,
              }
            : null,
        support: application.support
            ? {
                  purpose: application.support.purpose,
                  eventDescription: application.support.eventDescription,
                  justification: application.support.justification,
                  totalAmountNok: application.support.totalAmountNok,
                  budgetLink: application.support.budgetLink,
                  summary: application.support.summary,
                  group: application.support.group,
              }
            : null,
        boardCase: application.boardCase
            ? {
                  caseName: application.boardCase.caseName,
                  caseType: application.boardCase.caseType,
                  caseTypeLabel:
                      applicationCaseTypeLabels[application.boardCase.caseType],
                  background: application.boardCase.background,
                  assessment: application.boardCase.assessment,
                  recommendation: application.boardCase.recommendation,
              }
            : null,
        companyContact: application.companyContact
            ? {
                  company: application.companyContact.company,
                  eventTypes: application.companyContact.eventTypes,
                  semesters: application.companyContact.semesters,
                  comment: application.companyContact.comment,
              }
            : null,
    };
}

export function buildEmailDetails(
    application: ApplicationWithDetails,
): { label: string; value: string }[] {
    if (application.expense) {
        return [
            { label: "Gruppe", value: application.expense.group.name },
            { label: "Beløp", value: formatNok(application.expense.amountNok) },
            {
                label: "Dato",
                value: formatApplicationDate(application.expense.expenseDate),
            },
        ];
    }

    if (application.support) {
        return [
            { label: "Gruppe", value: application.support.group.name },
            {
                label: "Søknadsbeløp",
                value: formatNok(application.support.totalAmountNok),
            },
            { label: "Formål", value: application.support.purpose },
        ];
    }

    if (application.boardCase) {
        return [
            { label: "Sak", value: application.boardCase.caseName },
            {
                label: "Type",
                value: applicationCaseTypeLabels[
                    application.boardCase.caseType
                ],
            },
        ];
    }

    if (application.companyContact) {
        return [
            { label: "Bedrift", value: application.companyContact.company },
            {
                label: "Arrangementer",
                value: application.companyContact.eventTypes.join(", "),
            },
            {
                label: "Semester",
                value: application.companyContact.semesters.join(", "),
            },
        ];
    }

    return [];
}
