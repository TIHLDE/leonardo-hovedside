import { renderToBuffer } from "@react-pdf/renderer";
import { PDFDocument } from "pdf-lib";
import React from "react";
import type { StorageService } from "~/lib/storage";
import {
    applicationBudgetTypeLabels,
    applicationCaseTypeLabels,
    applicationTypeLabels,
    formatApplicationDate,
    formatNok,
} from "../labels";
import type { ApplicationWithDetails } from "../types";
import { ExpensePdf } from "./expense";
import { BoardCasePdf } from "./board-case";
import { SupportPdf } from "./support";

async function loadAttachments(
    bucket: StorageService,
    assetKeys: string[],
): Promise<{ imageDataUris: string[]; pdfs: Buffer[] }> {
    const imageDataUris: string[] = [];
    const pdfs: Buffer[] = [];

    for (const key of assetKeys) {
        const asset = await bucket.getAsset(key);
        const contentType = asset?.contentType;

        if (contentType?.startsWith("image/")) {
            const bytes = await bucket.download(key);
            imageDataUris.push(
                `data:${contentType};base64,${bytes.toString("base64")}`,
            );
            continue;
        }

        if (contentType === "application/pdf") {
            pdfs.push(await bucket.download(key));
        }
    }

    return { imageDataUris, pdfs };
}

async function appendPdfAttachments(
    document: Buffer,
    attachments: Buffer[],
): Promise<Buffer> {
    if (attachments.length === 0) return document;

    const merged = await PDFDocument.load(document);

    for (const attachment of attachments) {
        try {
            const source = await PDFDocument.load(attachment);
            const pages = await merged.copyPages(
                source,
                source.getPageIndices(),
            );
            for (const page of pages) merged.addPage(page);
        } catch (error) {
            console.error("Skipping unreadable PDF attachment", error);
        }
    }

    return Buffer.from(await merged.save());
}

export async function renderApplicationPdf(
    application: ApplicationWithDetails,
    bucket: StorageService,
): Promise<Buffer> {
    const { imageDataUris: images, pdfs } = await loadAttachments(
        bucket,
        application.attachments.map((attachment) => attachment.assetKey),
    );

    switch (application.type) {
        case "expense": {
            const expense = application.expense;
            if (!expense) {
                throw new Error(
                    `Expense application ${application.id} has no detail row`,
                );
            }

            return appendPdfAttachments(
                await renderToBuffer(
                    <ExpensePdf
                        name={application.contactName}
                        email={application.contactEmail}
                        amount={formatNok(expense.amountNok)}
                        date={formatApplicationDate(expense.expenseDate)}
                        description={expense.description}
                        accountNumber={expense.accountNumber}
                        groupName={expense.group.name}
                        budgetType={
                            applicationBudgetTypeLabels[expense.budgetType]
                        }
                        signature={application.signature}
                        receipts={images}
                    />,
                ),
                pdfs,
            );
        }

        case "support":
        case "sports_support": {
            const support = application.support;
            if (!support) {
                throw new Error(
                    `Support application ${application.id} has no detail row`,
                );
            }

            return appendPdfAttachments(
                await renderToBuffer(
                    <SupportPdf
                        title={applicationTypeLabels[application.type]}
                        name={application.contactName}
                        email={application.contactEmail}
                        groupName={support.group.name}
                        purpose={support.purpose}
                        eventDescription={support.eventDescription}
                        justification={support.justification}
                        totalAmount={formatNok(support.totalAmountNok)}
                        budgetLink={support.budgetLink}
                        summary={support.summary}
                        signature={application.signature}
                        budgetImages={images}
                    />,
                ),
                pdfs,
            );
        }

        case "board_case": {
            const boardCase = application.boardCase;
            if (!boardCase) {
                throw new Error(
                    `Board case application ${application.id} has no detail row`,
                );
            }

            return appendPdfAttachments(
                await renderToBuffer(
                    <BoardCasePdf
                        contactName={application.contactName}
                        contactEmail={application.contactEmail}
                        caseName={boardCase.caseName}
                        caseType={applicationCaseTypeLabels[boardCase.caseType]}
                        background={boardCase.background}
                        assessment={boardCase.assessment}
                        recommendation={boardCase.recommendation}
                        images={images}
                    />,
                ),
                pdfs,
            );
        }

        case "company_contact":
            throw new Error(
                `Application ${application.id} is a company contact enquiry and has no PDF`,
            );
    }
}

export { ExpensePdf, BoardCasePdf, SupportPdf };
