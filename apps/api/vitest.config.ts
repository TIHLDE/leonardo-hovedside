import { availableParallelism } from "node:os";
import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
    test: {
        setupFiles: ["./src/test/setup-env.ts"],
        coverage: {
            provider: "v8",
        },
        fileParallelism: true,
        testTimeout: 15_000,
        sequence: {
            concurrent: false,
        },
        maxWorkers: process.env.MAX_TEST_WORKERS
            ? Number(process.env.MAX_TEST_WORKERS)
            : Math.max(1, Math.floor(availableParallelism() / 2)),
        maxConcurrency: 1,
        server: {
            deps: {
                inline: [/@leonardo\//],
            },
        },
    },
    resolve: {
        alias: {
            "~": path.resolve(__dirname, "./src"),
        },
    },
});
