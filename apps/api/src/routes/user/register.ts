import { runTrustedSignUp, usernameFromStudentEmail } from "@leonardo/auth";
import {
    currentAcademicYear,
    syncBaselineRoles,
    syncDerivedStudyGroups,
} from "@leonardo/auth/feide";
import { schema } from "@leonardo/db";
import { validator } from "hono-openapi";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { requireAuthOrApiKey } from "~/middleware/auth-or-api-key";
import { registerUserInputSchema, registerUserResponseSchema } from "./schema";

const ALLOWED_PERMISSIONS = ["users:create", "root"];

export const registerUserRoute = route().post(
    "/register",
    describeRoute({
        tags: ["users"],
        summary: "Register a member from another Leonardo service",
        operationId: "registerUser",
        description:
            "Creates an account the same way the website's sign-up does — verification mail sent — and enrols the member in a study programme. The username is derived from the @stud.ntnu.no address, unless the caller names one, which also lifts the requirement that the address be a stud one. Requires an API key with 'users:create'.",
    })
        .schemaResponse({
            statusCode: 201,
            schema: registerUserResponseSchema,
            description: "Member created; a verification mail has been sent",
        })
        .badRequest({
            description:
                "Address is not @stud.ntnu.no and no username was given, password too short, or the study programme does not exist",
        })
        .unauthorized()
        .forbidden({ description: "Requires an API key with 'users:create'" })
        .response({
            statusCode: 409,
            description:
                "Conflict - a member already holds this NTNU username or address; they should log in rather than register",
        })
        .build(),
    requireAuthOrApiKey,
    validator("json", registerUserInputSchema),
    async (c) => {
        const { db, auth } = c.get("ctx");

        const apiKey = c.get("apiKey");
        if (!apiKey) {
            throw new HTTPException(403, {
                message: "This route requires an API key",
            });
        }
        if (!apiKey.permissions.some((p) => ALLOWED_PERMISSIONS.includes(p))) {
            throw new HTTPException(403, {
                message: "API key lacks the 'users:create' permission",
            });
        }

        const {
            name,
            email,
            password,
            studyProgramSlug,
            username: chosenUsername,
        } = c.req.valid("json");

        const studyGroup = await db.query.group.findFirst({
            where: { slug: studyProgramSlug },
            columns: { slug: true, type: true },
        });
        if (!studyGroup || studyGroup.type.toLowerCase() !== "study") {
            throw new HTTPException(400, {
                message: `No study programme with slug "${studyProgramSlug}"`,
            });
        }

        const derivedUsername =
            chosenUsername ?? usernameFromStudentEmail(email);
        if (derivedUsername) {
            const existing = await db.query.user.findFirst({
                where: { username: derivedUsername },
                columns: { id: true },
            });
            if (existing) {
                throw new HTTPException(409, {
                    message: `Brukeren "${derivedUsername}" finnes allerede. Logg inn i stedet — med Feide, eller med «glemt passord» hvis passordet er borte.`,
                });
            }
        }

        let userId: string;
        try {
            const result = await runTrustedSignUp(chosenUsername, () =>
                auth.api.signUpEmail({ body: { name, email, password } }),
            );
            userId = result.user.id;
        } catch (err) {
            const status =
                typeof (err as { statusCode?: unknown })?.statusCode ===
                "number"
                    ? ((err as { statusCode: number }).statusCode as number)
                    : 400;
            const message =
                typeof (err as { body?: { message?: unknown } })?.body
                    ?.message === "string"
                    ? ((err as { body: { message: string } }).body
                          .message as string)
                    : "Kunne ikke opprette brukeren";
            throw new HTTPException(status === 401 ? 400 : (status as 400), {
                message,
            });
        }

        const startYear = currentAcademicYear();

        await db.transaction(async (tx) => {
            const programme = await tx.query.studyProgram.findFirst({
                where: { slug: studyProgramSlug },
                columns: { id: true },
            });

            if (programme) {
                await tx
                    .insert(schema.studyProgramMembership)
                    .values({
                        userId,
                        studyProgramId: programme.id,
                        startYear,
                        startYearSource: "derived",
                    })
                    .onConflictDoNothing();
            }

            await syncDerivedStudyGroups(
                tx,
                userId,
                studyProgramSlug,
                startYear,
            );
            await syncBaselineRoles(tx, userId, true);
        });

        const created = await db.query.user.findFirst({
            where: { id: userId },
            columns: { username: true, email: true },
        });

        return c.json(
            {
                id: userId,
                username: created?.username ?? "",
                email: created?.email ?? email,
                emailVerificationRequired: true as const,
            },
            201,
        );
    },
);
