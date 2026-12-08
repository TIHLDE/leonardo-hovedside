import { schema } from "@leonardo/db";
import { eq } from "drizzle-orm";
import type { AppContext } from "~/lib/ctx";

async function managedRolePermissions(): Promise<Record<string, string[]>> {
    const { PERMISSIONS } = await import("@leonardo/auth/rbac");

    return {
        root: Array.from(PERMISSIONS),
    };
}

export async function backfillRolePermissions({ db }: AppContext) {
    for (const [roleName, expected] of Object.entries(
        await managedRolePermissions(),
    )) {
        const existing = await db.query.role.findFirst({
            where: { name: roleName },
        });
        if (!existing) continue;

        const current = new Set(existing.permissions ?? []);
        const missing = expected.filter((p) => !current.has(p));
        if (missing.length === 0) continue;

        await db
            .update(schema.role)
            .set({ permissions: [...(existing.permissions ?? []), ...missing] })
            .where(eq(schema.role.id, existing.id));
    }
}

export default async ({ db }: AppContext) => {
    const { PERMISSIONS } = await import("@leonardo/auth/rbac");

    await db
        .insert(schema.role)
        .values({
            name: "root",
            description: "System administrator with full access",
            position: 3,
            permissions: Array.from(PERMISSIONS),
        })
        .onConflictDoNothing();

    await db
        .insert(schema.role)
        .values({
            name: "member",
            description:
                "Active Leonardo member (student) — can participate in events and group life",
            position: 2,
            permissions: [
                "events:view",
                "events:registrations:create",
                "news:view",
                "jobs:view",
                "groups:view",
                "forms:view",
            ],
        })
        .onConflictDoNothing();

    await db
        .insert(schema.role)
        .values({
            name: "alumni",
            description:
                "Former Leonardo member — view access and own history, no event registration",
            position: 1,
            permissions: [
                "events:view",
                "news:view",
                "jobs:view",
                "groups:view",
            ],
        })
        .onConflictDoNothing();
};
