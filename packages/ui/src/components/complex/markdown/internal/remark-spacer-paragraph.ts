import type {
    Heading,
    Nodes,
    Paragraph,
    Parents,
    Root,
    RootContent,
} from "mdast";

const BLANK = /^[\s ​﻿]*$/;
const LEADING_BLANK = /^[\s ​﻿]+/;
const TRAILING_BLANK = /[\s ​﻿]+$/;

function hasChildren(node: Nodes): node is Parents {
    return Array.isArray((node as Parents).children);
}

function isBlankParagraph(node: RootContent): boolean {
    if (node.type !== "paragraph") return false;
    return node.children.every(
        (child) =>
            child.type === "break" ||
            (child.type === "text" && BLANK.test(child.value)),
    );
}

function isBlankInline(child: Paragraph["children"][number]): boolean {
    return (
        child.type === "break" ||
        (child.type === "text" && BLANK.test(child.value))
    );
}

function trimEdges(node: Paragraph | Heading): void {
    const children = [...node.children];
    const peel = () => {
        while (children.length > 0 && isBlankInline(children[0]!)) {
            children.shift();
        }
        while (
            children.length > 0 &&
            isBlankInline(children[children.length - 1]!)
        ) {
            children.pop();
        }
    };
    peel();
    const first = children[0];
    if (first?.type === "text") {
        first.value = first.value.replace(LEADING_BLANK, "");
    }
    const last = children[children.length - 1];
    if (last?.type === "text") {
        last.value = last.value.replace(TRAILING_BLANK, "");
    }
    peel();
    node.children = children;
}

function toSpacer(node: Paragraph): Paragraph {
    return {
        ...node,
        children: [],
        data: { ...node.data, hProperties: { "data-spacer": "" } },
    };
}

function isSpacer(node: RootContent): boolean {
    return (
        node.type === "paragraph" &&
        node.children.length === 0 &&
        node.data?.hProperties !== undefined
    );
}

const SECTION_BREAK_LINES = 3;

function insertGapSpacers(node: Parents): void {
    if (
        node.type !== "root" &&
        node.type !== "blockquote" &&
        node.type !== "containerDirective"
    ) {
        return;
    }
    const out: RootContent[] = [];
    let previous: RootContent | undefined;
    for (const child of node.children as RootContent[]) {
        const from = previous?.position?.end.line;
        const to = child.position?.start.line;
        if (
            previous &&
            previous.type !== "heading" &&
            !isSpacer(previous) &&
            !isSpacer(child) &&
            from !== undefined &&
            to !== undefined &&
            to - from >= SECTION_BREAK_LINES
        ) {
            out.push({
                type: "paragraph",
                children: [],
                data: { hProperties: { "data-spacer": "" } },
            });
        }
        out.push(child);
        previous = child;
    }
    node.children = out as Parents["children"];
}

function convertBlankParagraphs(node: Nodes): void {
    if (!hasChildren(node)) return;
    for (const child of node.children) {
        if (child.type === "paragraph" || child.type === "heading") {
            trimEdges(child);
        }
    }
    const children = node.children as RootContent[];
    const last = children.length - 1;
    node.children = children
        .map((child, index) => {
            if (!isBlankParagraph(child)) return child;
            if (index === 0 || index === last) return null;
            if (children[index - 1]?.type === "heading") return null;
            return toSpacer(child as Paragraph);
        })
        .filter((child) => child !== null) as Parents["children"];
    insertGapSpacers(node);
    for (const child of node.children) convertBlankParagraphs(child);
}

export function remarkSpacerParagraphs() {
    return (tree: Root) => {
        convertBlankParagraphs(tree);
    };
}
