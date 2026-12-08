import type { ApplicationType } from "@leonardo/db/schema";

const recipientsByType: Record<ApplicationType, string[]> = {
    expense: ["finansminister@tihlde.org"],
    support: ["finansminister@tihlde.org", "hs@tihlde.org"],
    sports_support: ["idkomleder@tihlde.org", "idkom@tihlde.org"],
    hs_case: ["hs@tihlde.org"],
    company_contact: ["naeringslivsminister@tihlde.org"],
};

export function recipientsFor(type: ApplicationType): string[] {
    return recipientsByType[type];
}
