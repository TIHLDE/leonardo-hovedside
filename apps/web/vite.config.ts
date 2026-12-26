import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { nitro } from "nitro/vite";
import { defineConfig, type Plugin } from "vite";

const dictionaryDir = dirname(
    createRequire(import.meta.url).resolve("dictionary-nb"),
);
const dictionaryFiles = ["index.aff", "index.dic"] as const;
const dictionaryPath = (file: string) => `dictionaries/nb/${file}.txt`;

function norwegianDictionary(): Plugin {
    return {
        name: "leonardo:norwegian-dictionary",
        configureServer(server) {
            server.middlewares.use((req, res, next) => {
                const file = dictionaryFiles.find(
                    (name) => req.url === `/${dictionaryPath(name)}`,
                );
                if (!file) return next();
                res.setHeader("content-type", "text/plain; charset=utf-8");
                res.end(readFileSync(join(dictionaryDir, file)));
            });
        },
        generateBundle() {
            if (this.environment.name !== "client") return;
            for (const file of dictionaryFiles) {
                this.emitFile({
                    type: "asset",
                    fileName: dictionaryPath(file),
                    source: readFileSync(join(dictionaryDir, file)),
                });
            }
        },
    };
}

export default defineConfig({
    resolve: {
        tsconfigPaths: true,
    },
    plugins: [
        tailwindcss(),
        norwegianDictionary(),
        tanstackStart(),
        nitro(),
        viteReact(),
    ],
});
