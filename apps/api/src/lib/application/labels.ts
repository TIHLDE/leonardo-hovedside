import type {
    ApplicationBudgetType,
    ApplicationCaseType,
    ApplicationStatus,
    ApplicationType,
} from "@leonardo/db/schema";

export const applicationTypeLabels: Record<ApplicationType, string> = {
    expense: "Utlegg",
    support: "Søknad om støtte",
    sports_support: "Søknad om støtte til idrettslag",
    board_case: "Sak til styret",
    company_contact: "Henvendelse fra bedrift",
};

export const applicationStatusLabels: Record<ApplicationStatus, string> = {
    new: "Ny",
    in_progress: "Under behandling",
    approved: "Godkjent",
    rejected: "Avslått",
};

export const applicationBudgetTypeLabels: Record<
    ApplicationBudgetType,
    string
> = {
    social_budget: "Sosialbudsjett",
    group_budget: "Gruppebudsjett",
    approved_board_application: "Godkjent søknad til styret",
    approved_sports_application: "Godkjent søknad om idrettsstøtte",
};

export const applicationCaseTypeLabels: Record<ApplicationCaseType, string> = {
    discussion: "Diskusjonssak",
    decision: "Vedtakssak",
    orientation: "Orienteringssak",
};

export function formatApplicationDate(isoDate: string): string {
    const [year, month, day] = isoDate.split("-");
    if (!year || !month || !day) return isoDate;
    return `${day}.${month}.${year}`;
}

export function formatNok(amount: number): string {
    const formatted = new Intl.NumberFormat("nb-NO", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(amount);
    return `${formatted} kr`;
}
