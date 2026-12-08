import { hasPermission } from "@leonardo/auth/rbac";
import { HTTPException } from "hono/http-exception";
import { isMemberAudience } from "~/lib/auth";
import { HTTPAppException } from "~/lib/errors";
import { describeRoute } from "~/lib/openapi";
import { route } from "~/lib/route";
import { computeUserClassYear } from "~/lib/event/priority";
import { deriveStudyFromGroups, loadStudyGroupRows } from "~/lib/user/study";
import { requireAuthAllowPending } from "~/middleware/auth";
import { userProfileSchema } from "./schema";

export const getUserRoute = route().get(
    "/:id",
    describeRoute({
        tags: ["users"],
        summary: "Get user profile",
        operationId: "getUserProfile",
        description:
            "Public profile of a single user: name, bio, links, study programme and group memberships. Requires being signed in.",
    })
        .schemaResponse({
            statusCode: 200,
            schema: userProfileSchema,
            description: "User profile",
        })
        .notFound({ description: "User not found" })
        .errorResponses([
            HTTPAppException.Forbidden(
                "Kontoen din venter på godkjenning fra en administrator.",
            ),
        ])
        .build(),
    requireAuthAllowPending,
    async (c) => {
        const ctx = c.get("ctx");
        const { db } = ctx;
        const identifier = c.req.param("id");
        const viewer = c.get("user");

        const user = await db.query.user.findFirst({
            where: { OR: [{ id: identifier }, { username: identifier }] },
            columns: {
                id: true,
                name: true,
                username: true,
                email: true,
                image: true,
                createdAt: true,
            },
        });

        if (!user) {
            throw new HTTPException(404, {
                message: `User "${identifier}" not found`,
            });
        }

        if (!isMemberAudience(viewer) && user.id !== viewer.id) {
            throw HTTPAppException.Forbidden(
                "Kontoen din venter på godkjenning fra en administrator.",
            );
        }

        const canSeeEmail =
            user.id === viewer.id ||
            (await hasPermission(ctx, viewer.id, "users:view"));

        const [settings, memberships, history] = await Promise.all([
            db.query.userSettings.findFirst({
                where: { userId: user.id },
                columns: {
                    imageUrl: true,
                    bioDescription: true,
                    githubUrl: true,
                    linkedinUrl: true,
                },
            }),
            db.query.groupMembership.findMany({
                where: { userId: user.id },
                with: { group: true },
            }),
            db.query.groupMembershipHistory.findMany({
                where: { userId: user.id },
                orderBy: { endedAt: "desc" },
                with: { group: true },
            }),
        ]);

        const studyRows =
            (await loadStudyGroupRows(c.get("ctx"), [user.id])).get(user.id) ??
            [];
        const { studyProgram, studyStartYear } =
            deriveStudyFromGroups(studyRows);

        const classYear = computeUserClassYear(studyRows);

        const currentSlugs = new Set(memberships.map((m) => m.groupSlug));
        const seenSlugs = new Set<string>();
        const formerGroups = history.filter((entry) => {
            if (
                currentSlugs.has(entry.groupSlug) ||
                seenSlugs.has(entry.groupSlug)
            ) {
                return false;
            }
            seenSlugs.add(entry.groupSlug);
            return true;
        });

        return c.json({
            id: user.id,
            name: user.name,
            username: user.username ?? null,
            email: canSeeEmail ? user.email : null,
            image: settings?.imageUrl ?? user.image ?? null,
            bio: settings?.bioDescription ?? null,
            githubUrl: settings?.githubUrl ?? null,
            linkedinUrl: settings?.linkedinUrl ?? null,
            studyProgram,
            studyStartYear,
            classYear,
            groups: memberships.map((m) => ({
                slug: m.groupSlug,
                name: m.group.name,
                type: m.group.type,
                logoUrl: m.group.logoUrl ?? null,
                role: m.role,
            })),
            formerGroups: formerGroups.map((entry) => ({
                slug: entry.groupSlug,
                name: entry.group.name,
                type: entry.group.type,
                logoUrl: entry.group.logoUrl ?? null,
                role: entry.role,
                startedAt: entry.startedAt.toISOString(),
                endedAt: entry.endedAt.toISOString(),
            })),
            createdAt: user.createdAt.toISOString(),
        });
    },
);
