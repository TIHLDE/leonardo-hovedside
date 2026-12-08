import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { type DbRelations, relations } from "@leonardo/db";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import { test } from "vitest";
import { createApp } from "~/index";
import {
    type AppContext,
    createAppServices,
    createTestAppContext as createBaseTestAppContext,
} from "~/lib/ctx";
import { createTestUtils } from "./util";

export type TestAppContext = AppContext & {
    _pglite: PGlite;
};

const PGLITE_BASELINE_CACHE_VERSION = "v1";

const migrationsFolder = resolve(process.cwd(), "../../packages/db/drizzle");

async function getMigratedBaselinePath(): Promise<string> {
    const hash = createHash("sha256");
    hash.update(PGLITE_BASELINE_CACHE_VERSION);

    const entries = await readdir(migrationsFolder, { withFileTypes: true });
    const migrationFolders = entries
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
        .sort();

    for (const folder of migrationFolders) {
        hash.update(folder);
        hash.update(
            await readFile(join(migrationsFolder, folder, "migration.sql")),
        );
    }

    const baselineDir = join(tmpdir(), "leonardo-api-pglite");
    const baselinePath = join(baselineDir, `${hash.digest("hex")}.tar`);

    try {
        await readFile(baselinePath);
        return baselinePath;
    } catch {
        await mkdir(baselineDir, { recursive: true });
    }

    const pglite = new PGlite();
    try {
        const db = drizzle({ client: pglite });

        await migrate(db, { migrationsFolder });

        const baseline = await pglite.dumpDataDir();
        const baselineBuffer = Buffer.from(await baseline.arrayBuffer());
        const temporaryPath = `${baselinePath}.${process.pid}.tmp`;

        await writeFile(temporaryPath, baselineBuffer);
        await rename(temporaryPath, baselinePath);

        return baselinePath;
    } finally {
        await pglite.close();
    }
}

type WorkerDatabase = {
    pglite: PGlite;
    reset: () => Promise<void>;
};

async function createWorkerDatabase(): Promise<WorkerDatabase> {
    const baselinePath = await getMigratedBaselinePath();
    const baselineBuffer = await readFile(baselinePath);
    const pglite = new PGlite({
        loadDataDir: new Blob([new Uint8Array(baselineBuffer)]),
    });

    await pglite.waitReady;

    const { rows: tables } = await pglite.query<{ name: string }>(
        `SELECT tablename AS name FROM pg_tables
         WHERE schemaname = 'public' ORDER BY tablename`,
    );

    const { rows: sequences } = await pglite.query<{
        name: string;
        lastValue: string | null;
    }>(
        `SELECT sequencename AS name, last_value::text AS "lastValue"
         FROM pg_sequences WHERE schemaname = 'public'`,
    );
    const restoreSequences = sequences.map(({ name, lastValue }) =>
        lastValue === null
            ? `ALTER SEQUENCE public."${name}" RESTART;`
            : `SELECT setval('public."${name}"', ${lastValue}, true);`,
    );

    const resetSql = [
        tables.length > 0
            ? `TRUNCATE ${tables.map(({ name }) => `public."${name}"`).join(", ")};`
            : "",
        ...restoreSequences,
    ].join("\n");

    return {
        pglite,
        reset: async () => {
            await pglite.transaction(async (tx) => {
                await tx.exec(resetSql);
            });
        },
    };
}

async function createTestAppContext(pglite: PGlite): Promise<TestAppContext> {
    const db = drizzle({ client: pglite, relations });

    const defaultContext = await createBaseTestAppContext({
        db: db as unknown as NodePgDatabase<DbRelations>,
    });

    return {
        ...defaultContext,
        _pglite: pglite,
    };
}

function snapshotMethods(target: object): Map<PropertyKey, unknown> {
    return new Map(
        Reflect.ownKeys(target)
            .map((key) => [key, Reflect.get(target, key)] as const)
            .filter(([, value]) => typeof value === "function"),
    );
}

function restoreMethods(
    target: object,
    snapshot: Map<PropertyKey, unknown>,
): void {
    for (const key of Reflect.ownKeys(target)) {
        const value = Reflect.get(target, key);
        if (typeof value !== "function") continue;
        if (!snapshot.has(key)) {
            Reflect.deleteProperty(target, key);
        } else if (snapshot.get(key) !== value) {
            Reflect.set(target, key, snapshot.get(key));
        }
    }
}

export type IntegrationTestContext = {
    app: Awaited<ReturnType<typeof createApp>>;
    utils: ReturnType<typeof createTestUtils>;
} & AppContext;

export const integrationTest = test.extend<{
    ctx: IntegrationTestContext;
    workerDatabase: WorkerDatabase;
}>({
    workerDatabase: [
        // biome-ignore lint/correctness/noEmptyPattern: Destructing pattern required here but is empty
        async ({}, use) => {
            const workerDatabase = await createWorkerDatabase();
            try {
                await use(workerDatabase);
            } finally {
                await workerDatabase.pglite.close();
            }
        },
        { scope: "worker" },
    ],
    ctx: [
        async ({ workerDatabase }, use) => {
            const { pglite, reset } = workerDatabase;
            const methods = snapshotMethods(pglite);

            await reset();

            const testContext = await createTestAppContext(pglite);

            const app = await createApp({
                ctx: testContext,
                service: createAppServices(testContext),
            });

            try {
                await use({
                    ...testContext,
                    app,
                    utils: createTestUtils({ ...testContext, app }),
                });
            } finally {
                restoreMethods(pglite, methods);
            }
        },
        { scope: "test", auto: true },
    ],
});
