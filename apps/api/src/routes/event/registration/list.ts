import { schema } from "@leonardo/db";
import { registrationStatusVariants } from "@leonardo/db/schema";
import { EmptyFilter, and, eq, inArray } from "drizzle-orm";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import z from "zod";
import { DEFAULT_STATUSES, canActOnEvent } from "~/lib/event/access";
import { computeClassStanding } from "~/lib/event/priority";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { userImageExtra } from "~/lib/user/avatar";
import {
    type StudyGroupRow,
    deriveStudyFromGroups,
    loadStudyGroupRows,
} from "~/lib/user/study";
import { requireAuth } from "~/middleware/auth";
import {
    PaginationSchema,
    getNextPage,
    getPageOffset,
    getTotalPages,
} from "~/middleware/pagination";
import { eventRegistrationListResponseSchema } from "../schema";

const querySchema = PaginationSchema.extend({
    status: z
        .string()
        .optional()
        .describe(
            "Comma-separated registration statuses to include. Admin only; defaults to registered,attended,no_show.",
        ),
});

export const getAllRegistrationsForEventsRoute = route().get(
    "/:eventId/registration",
    describeRoute({
        tags: ["events"],
        summary: "Get event registrations",
        operationId: "listEventRegistrations",
        description:
            "Retrieve a paginated list of users registered for a specific event. Members only — who attends is not something the open internet gets to enumerate; the event itself carries a public `registeredCount` for the visible number. Event admins additionally receive email, registration time, waitlist position and payment status, and may filter by registration status.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: eventRegistrationListResponseSchema,
            description: "OK",
        })
        .badRequest({ description: "Unknown registration status" })
        .unauthorized({ description: "Authentication required" })
        .forbidden({
            description: "Filtering by status requires event admin permissions",
        })
        .build(),
    requireAuth,
    validator("query", querySchema),
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const { pageSize, page, status } = c.req.valid("query");
        const eventId = c.req.param("eventId");

        const user = c.get("user");
        const isEventAdmin = await canActOnEvent(ctx, user.id, eventId, [
            "events:update",
            "events:manage",
            "events:registrations:view",
        ]);

        let statuses: readonly string[] = DEFAULT_STATUSES;
        if (status) {
            if (!isEventAdmin) {
                throw new HTTPException(403, {
                    message:
                        "Filtering registrations by status requires event admin permissions",
                });
            }

            const requested = status
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean);
            const unknown = requested.filter(
                (s) =>
                    !(registrationStatusVariants as readonly string[]).includes(
                        s,
                    ),
            );
            if (unknown.length > 0) {
                throw new HTTPException(400, {
                    message: `Unknown registration status: ${unknown.join(", ")}`,
                });
            }
            if (requested.length > 0) {
                statuses = requested;
            }
        }

        const filters = (registration: typeof schema.eventRegistration) =>
            and(
                eq(registration.eventId, eventId),
                inArray(
                    registration.status,
                    statuses as unknown as (typeof registrationStatusVariants)[number][],
                ),
            );

        const registrationCount = await db.$count(
            schema.eventRegistration,
            filters(schema.eventRegistration),
        );

        const registrations = await db.query.eventRegistration.findMany({
            orderBy: { createdAt: "asc" },
            where: {
                RAW: (registration) => filters(registration) ?? EmptyFilter,
            },
            limit: pageSize,
            offset: getPageOffset(page, pageSize),
            with: {
                user: {
                    columns: {
                        id: true,
                        name: true,
                        email: true,
                    },
                    extras: userImageExtra,
                },
            },
        });

        type PaymentRow = typeof schema.eventPayment.$inferSelect;
        const paymentByUserId = new Map<string, PaymentRow>();

        if (isEventAdmin && registrations.length > 0) {
            const userIds = registrations.map((r) => r.userId);
            const payments = await db.query.eventPayment.findMany({
                where: { eventId, userId: { in: userIds } },
            });

            const rank = (s: string) =>
                s === "paid" ? 2 : s === "pending" ? 1 : 0;
            for (const payment of payments) {
                const current = paymentByUserId.get(payment.userId);
                const isBetter =
                    !current ||
                    rank(payment.status) > rank(current.status) ||
                    (rank(payment.status) === rank(current.status) &&
                        payment.createdAt > current.createdAt);
                if (isBetter) {
                    paymentByUserId.set(payment.userId, payment);
                }
            }
        }

        const studyByUser = isEventAdmin
            ? await loadStudyGroupRows(
                  ctx,
                  registrations.map((r) => r.userId),
              )
            : new Map<string, StudyGroupRow[]>();

        const totalPages = getTotalPages(registrationCount, pageSize);

        const returnRegistrations = registrations.map((r) => {
            const payment = paymentByUserId.get(r.userId);
            const studyRows = studyByUser.get(r.userId) ?? [];
            const study = deriveStudyFromGroups(studyRows);
            const standing = computeClassStanding(studyRows);
            return {
                id: r.userId,
                image: r.user.image,
                name: r.user.name,
                ...(isEventAdmin
                    ? {
                          allowPhoto: r.allowPhoto,
                          status: r.status,
                          attendedAt: r.attendedAt?.toISOString() ?? null,
                          email: r.user.email,
                          registeredAt: r.createdAt.toISOString(),
                          waitlistPosition: r.waitlistPosition,
                          payment: payment
                              ? {
                                    id: payment.id,
                                    status: payment.status,
                                    amountMinor: payment.amountMinor,
                                    currency: payment.currency,
                                    expiresAt:
                                        payment.expiresAt?.toISOString() ??
                                        null,
                                    receivedPaymentAt:
                                        payment.receivedPaymentAt?.toISOString() ??
                                        null,
                                }
                              : null,
                          studyProgram: study.studyProgram,
                          studyStartYear: study.studyStartYear,
                          classYear: standing.classYear,
                          isAlumni: standing.isAlumni,
                          studyVerification: study.verification,
                      }
                    : {}),
            };
        });

        return c.json({
            totalCount: registrationCount,
            pages: totalPages,
            nextPage: getNextPage(page, totalPages),
            registeredUsers: returnRegistrations,
        } satisfies z.infer<typeof eventRegistrationListResponseSchema>);
    },
);
