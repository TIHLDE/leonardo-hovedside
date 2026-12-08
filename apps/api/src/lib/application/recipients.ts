import type { ApplicationType } from "@leonardo/db/schema";
import { FINANCE_EMAIL as FINANCE } from "./groups";

const LEADER = "ilpresidente@industrielldesign.no";

const recipientsByType: Record<ApplicationType, string[]> = {
    expense: [FINANCE],
    support: [FINANCE, LEADER],
    sports_support: [FINANCE],
    board_case: [LEADER],
    company_contact: ["bedriftskontakt@industrielldesign.no"],
};

export function recipientsFor(type: ApplicationType): string[] {
    return recipientsByType[type];
}
