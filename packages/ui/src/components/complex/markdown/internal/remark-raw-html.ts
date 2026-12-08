import type { Image, Link, PhrasingContent, Root, RootContent } from "mdast";
import type { ContainerDirective } from "mdast-util-directive";
import type { Plugin } from "unified";
import { visit, SKIP } from "unist-util-visit";

import type { DirectiveRegistry } from "../directive";

export const GALLERY_DIRECTIVE = "gallery";

const TAG =
    /<(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)((?:\s+[^\s"'=<>`]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g;

const SKJULT_INNHOLD = new Set(["script", "style", "template", "noscript"]);
const ATTR = /([^\s"'=<>`/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

const ENTITIES: Record<string, string> = {
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'",
    "&nbsp;": " ",
};

function decodeEntities(value: string): string {
    return value.replace(
        /&(?:amp|lt|gt|quot|apos|nbsp|#39);/g,
        (match) => ENTITIES[match] ?? match,
    );
}

function attributesOf(raw: string): Record<string, string> {
    const attrs: Record<string, string> = {};
    for (const match of raw.matchAll(ATTR)) {
        const value = match[2] ?? match[3] ?? match[4] ?? "";
        attrs[match[1]!.toLowerCase()] = decodeEntities(value);
    }
    return attrs;
}

function safeUrl(url: string | undefined): string | null {
    if (!url) return null;
    const trimmed = url.trim();
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (/^[./]/.test(trimmed)) return trimmed;
    return null;
}

function convertHtml(value: string): PhrasingContent[] {
    const out: PhrasingContent[] = [];
    let cursor = 0;

    let skjuler: string | null = null;

    const pushText = (text: string) => {
        if (skjuler) return;
        const decoded = decodeEntities(text);
        if (decoded.trim() === "") return;
        out.push({ type: "text", value: decoded });
    };

    for (const match of value.matchAll(TAG)) {
        pushText(value.slice(cursor, match.index));
        cursor = match.index + match[0].length;
        const lukkes = match[1] === "/";
        const name = match[2]!.toLowerCase();
        const attrs = attributesOf(match[3] ?? "");
        if (skjuler) {
            if (lukkes && name === skjuler) skjuler = null;
            continue;
        }
        if (SKJULT_INNHOLD.has(name)) {
            if (!lukkes) skjuler = name;
            continue;
        }
        if (name === "br") {
            out.push({ type: "break" });
            continue;
        }
        if (name === "img") {
            const url = safeUrl(attrs["src"]);
            if (!url) continue;
            const image: Image = {
                type: "image",
                url,
                alt: attrs["alt"] ?? null,
                title: null,
            };
            out.push(image);
            continue;
        }
        if (name === "iframe") {
            const url = safeUrl(attrs["src"]);
            if (!url) continue;
            const link: Link = {
                type: "link",
                url,
                title: null,
                children: [{ type: "text", value: url }],
            };
            out.push(link);
            continue;
        }
    }
    pushText(value.slice(cursor));
    return out;
}

const PHRASING_PARENTS = new Set([
    "paragraph",
    "heading",
    "tableCell",
    "emphasis",
    "strong",
    "delete",
    "link",
    "linkReference",
]);

function toBlock(
    converted: PhrasingContent[],
    registry: DirectiveRegistry,
): RootContent[] {
    if (converted.length === 0) return [];
    const images = converted.filter((node) => node.type === "image");
    if (images.length > 1 && registry.has(GALLERY_DIRECTIVE)) {
        const gallery: ContainerDirective = {
            type: "containerDirective",
            name: GALLERY_DIRECTIVE,
            attributes: {},
            children: images.map((image) => ({
                type: "paragraph",
                children: [image],
            })),
        };
        const resten = converted.filter((node) => node.type !== "image");
        return resten.length > 0
            ? [gallery, { type: "paragraph", children: resten }]
            : [gallery];
    }
    return [{ type: "paragraph", children: converted }];
}

export function buildRemarkRawHtmlPlugin(
    registry: DirectiveRegistry,
): Plugin<[], Root> {
    return () => (tree: Root) => {
        visit(tree, "html", (node, index, parent) => {
            if (!parent || index === undefined) return;
            const converted = convertHtml(node.value);
            let lagtInn = converted.length;
            if (PHRASING_PARENTS.has(parent.type)) {
                (parent.children as PhrasingContent[]).splice(
                    index,
                    1,
                    ...converted,
                );
            } else {
                const replacement = toBlock(converted, registry);
                lagtInn = replacement.length;
                (parent.children as RootContent[]).splice(
                    index,
                    1,
                    ...replacement,
                );
            }
            return [SKIP, index + lagtInn];
        });
    };
}
