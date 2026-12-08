import { unified, type Processor } from "unified";
import remarkParse from "remark-parse";
import remarkStringify from "remark-stringify";
import remarkGfm from "remark-gfm";
import remarkDirective from "remark-directive";
import remarkBreaks from "remark-breaks";
import type { Root } from "mdast";

import type { DirectiveRegistry } from "../directive";
import { emptyRegistry } from "../directive";

import { buildRemarkRawHtmlPlugin } from "./remark-raw-html";
import { remarkSpacerParagraphs } from "./remark-spacer-paragraph";

export function createParser(
    registry: DirectiveRegistry = emptyRegistry,
): Processor<Root, Root, Root, Root, string> {
    return unified()
        .use(remarkParse)
        .use(remarkGfm)
        .use(remarkBreaks)
        .use(remarkDirective)
        .use(buildRemarkRawHtmlPlugin(registry))
        .use(remarkSpacerParagraphs) as unknown as Processor<
        Root,
        Root,
        Root,
        Root,
        string
    >;
}

export function createStringifier(): Processor<
    undefined,
    undefined,
    Root,
    Root,
    string
> {
    return unified()
        .use(remarkStringify, {
            bullet: "-",
            emphasis: "*",
            fences: true,
            listItemIndent: "one",
            rule: "-",
        })
        .use(remarkGfm)
        .use(remarkDirective) as unknown as Processor<
        undefined,
        undefined,
        Root,
        Root,
        string
    >;
}

export function parseMarkdown(
    markdown: string,
    registry: DirectiveRegistry = emptyRegistry,
): Root {
    const processor = createParser(registry);
    return processor.runSync(processor.parse(markdown));
}

export function stringifyMdast(tree: Root): string {
    const out = createStringifier().stringify(tree);
    return out.trimEnd() + "\n";
}
