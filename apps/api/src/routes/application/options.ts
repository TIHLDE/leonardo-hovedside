import { schema } from "@leonardo/db";
import {
    applicationBudgetTypeVariants,
    applicationCaseTypeVariants,
} from "@leonardo/db/schema";
import { asc } from "drizzle-orm";
import {
    financeEmailForGroup,
    isSelectableGroupType,
} from "~/lib/application/groups";
import {
    applicationBudgetTypeLabels,
    applicationCaseTypeLabels,
} from "~/lib/application/labels";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuth } from "~/middleware/auth";
import { applicationOptionsSchema } from "./schema";

export const optionsRoute = route().get(
    "/options",
    describeRoute({
        tags: ["applications"],
        summary: "Get application form options",
        operationId: "getApplicationOptions",
        description:
            "Groups selectable in the application forms, their økonomiansvarlig addresses, and the budget/case type labels.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: applicationOptionsSchema,
            description: "Form options",
        })
        .unauthorized()
        .build(),
    requireAuth,
    async (c) => {
        const { db } = c.get("ctx");

        const groups = await db
            .select({
                slug: schema.group.slug,
                name: schema.group.name,
                type: schema.group.type,
            })
            .from(schema.group)
            .orderBy(asc(schema.group.name));

        const selectable = groups
            .filter((group) => isSelectableGroupType(group.type))
            .map(({ slug, name }) => ({ slug, name }));

        return c.json(
            {
                groups: selectable,
                ccOptions: selectable.map((group) => ({
                    ...group,
                    email: financeEmailForGroup(group.slug),
                })),
                budgetTypes: applicationBudgetTypeVariants.map((value) => ({
                    value,
                    label: applicationBudgetTypeLabels[value],
                })),
                caseTypes: applicationCaseTypeVariants.map((value) => ({
                    value,
                    label: applicationCaseTypeLabels[value],
                })),
            },
            200,
        );
    },
);
