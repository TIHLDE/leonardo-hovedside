import { readFileSync, writeFileSync } from "node:fs";
import { parseSync } from "oxc-parser";

const SOURCE_GLOBS = [
    "*.ts",
    "*.tsx",
    "*.mts",
    "*.cts",
    "*.js",
    "*.mjs",
    "*.cjs",
    "*.css",
];

const HASH_COMMENT_GLOBS = ["*Dockerfile*", "*.yml", "*.yaml", "*.sh"];

const HASH_DIRECTIVE =
    /^#!|^#\s*(syntax|escape|check)=|^#\s*shellcheck\s|^#\s*yaml-language-server:/;

const GENERATED_PATHS = [
    /\/generated\//,
    /routeTree\.gen\.ts$/,
    /^packages\/db\/drizzle\//,
];

const TOOL_DIRECTIVE =
    /^\s*(oxlint-|eslint-|@ts-|biome-ignore|prettier-ignore|istanbul ignore|[cv]8 ignore|@vite-ignore|webpackChunkName|@license|@preserve|[#@]__PURE__|@jsx)/;

const JSDOC_TYPE_TAG =
    /@(type|typedef|param\s*\{|returns?\s*\{|template|satisfies)/;

type Span = { start: number; end: number };

function trackedSourceFiles(): string[] {
    const result = Bun.spawnSync([
        "git",
        "ls-files",
        "--",
        ...SOURCE_GLOBS,
        ...HASH_COMMENT_GLOBS,
    ]);
    return new TextDecoder()
        .decode(result.stdout)
        .split("\n")
        .filter(
            (file) =>
                file && !GENERATED_PATHS.some((pattern) => pattern.test(file)),
        );
}

function isKept(text: string, file: string): boolean {
    if (text.startsWith("///")) return true;
    const body = text.replace(/^\/\/|^\/\*+|\*\/$/g, "");
    if (TOOL_DIRECTIVE.test(body)) return true;
    return /\.(c|m)?js$/.test(file) && JSDOC_TYPE_TAG.test(body);
}

function cssComments(source: string): Span[] {
    const spans: Span[] = [];
    let quote: string | null = null;
    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        if (quote) {
            if (char === "\\") i++;
            else if (char === quote) quote = null;
            continue;
        }
        if (char === '"' || char === "'") {
            quote = char;
            continue;
        }
        if (char === "/" && source[i + 1] === "*") {
            const end = source.indexOf("*/", i + 2);
            const stop = end === -1 ? source.length : end + 2;
            spans.push({ start: i, end: stop });
            i = stop - 1;
        }
    }
    return spans;
}

function scriptComments(file: string, source: string): Span[] {
    return parseSync(file, source).comments.map(({ start, end }) => ({
        start,
        end,
    }));
}

function widenToJsxExpression(source: string, span: Span): Span {
    let before = span.start - 1;
    while (before >= 0 && /[ \t\n]/.test(source[before])) before--;
    let after = span.end;
    while (after < source.length && /[ \t\n]/.test(source[after])) after++;
    if (source[before] === "{" && source[after] === "}") {
        return { start: before, end: after + 1 };
    }
    return span;
}

function widenToWholeLines(source: string, span: Span): Span {
    let lineStart = span.start;
    while (lineStart > 0 && /[ \t]/.test(source[lineStart - 1])) lineStart--;
    let lineEnd = span.end;
    while (lineEnd < source.length && /[ \t]/.test(source[lineEnd])) lineEnd++;
    const startsLine = lineStart === 0 || source[lineStart - 1] === "\n";
    const endsLine = lineEnd === source.length || source[lineEnd] === "\n";
    if (startsLine && endsLine) {
        return { start: lineStart, end: Math.min(lineEnd + 1, source.length) };
    }
    if (endsLine) return { start: lineStart, end: lineEnd };
    return span;
}

function isHashCommentFile(file: string): boolean {
    return /(^|\/)[^/]*Dockerfile[^/]*$|\.(ya?ml|sh)$/.test(file);
}

function wholeLineHashComments(source: string): Span[] {
    const spans: Span[] = [];
    let start = 0;
    for (const line of source.split("\n")) {
        const end = Math.min(start + line.length + 1, source.length);
        const trimmed = line.trimStart();
        if (trimmed.startsWith("#") && !HASH_DIRECTIVE.test(trimmed)) {
            spans.push({ start, end });
        }
        start += line.length + 1;
    }
    return spans;
}

function removableSpans(file: string, source: string): Span[] {
    if (isHashCommentFile(file)) return wholeLineHashComments(source);
    const all = file.endsWith(".css")
        ? cssComments(source)
        : scriptComments(file, source);
    const isJsx = file.endsWith(".tsx") || file.endsWith(".jsx");
    return all
        .filter((span) => !isKept(source.slice(span.start, span.end), file))
        .map((span) => (isJsx ? widenToJsxExpression(source, span) : span))
        .map((span) => widenToWholeLines(source, span));
}

function mergeOverlapping(spans: Span[]): Span[] {
    const merged: Span[] = [];
    for (const span of [...spans].sort((a, b) => a.start - b.start)) {
        const last = merged.at(-1);
        if (last && span.start <= last.end)
            last.end = Math.max(last.end, span.end);
        else merged.push({ ...span });
    }
    return merged;
}

function strip(source: string, spans: Span[]): string {
    let output = source;
    for (const span of mergeOverlapping(spans).reverse()) {
        output = output.slice(0, span.start) + output.slice(span.end);
    }
    return output;
}

const fix = process.argv.includes("--fix");
const offenders: { file: string; count: number }[] = [];

for (const file of trackedSourceFiles()) {
    const source = readFileSync(file, "utf8");
    const spans = removableSpans(file, source);
    if (spans.length === 0) continue;
    offenders.push({ file, count: spans.length });
    if (fix) writeFileSync(file, strip(source, spans));
}

const total = offenders.reduce((sum, { count }) => sum + count, 0);

if (fix) {
    console.log(`Removed ${total} comments from ${offenders.length} files.`);
} else if (total > 0) {
    for (const { file, count } of offenders) console.error(`${file}: ${count}`);
    console.error(
        `\n${total} comments in ${offenders.length} files. Put the why in a name, a test or docs/adr/, then run \`bun run lint:comments:fix\`.`,
    );
    process.exit(1);
} else {
    console.log("No comments found.");
}
