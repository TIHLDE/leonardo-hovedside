import type { schema } from "@leonardo/db";

export type ApplicationGroupRef = {
    slug: string;
    name: string;
};

export type ApplicationExpenseDetail = schema.ApplicationExpense & {
    group: ApplicationGroupRef;
};

export type ApplicationSupportDetail = schema.ApplicationSupport & {
    group: ApplicationGroupRef;
};

export type ApplicationWithDetails = schema.Application & {
    expense: ApplicationExpenseDetail | null;
    support: ApplicationSupportDetail | null;
    boardCase: schema.ApplicationBoardCase | null;
    companyContact: schema.ApplicationCompanyContact | null;
    attachments: schema.ApplicationAttachment[];
    submittedBy: { id: string; name: string } | null;
    handledBy: { id: string; name: string } | null;
};
