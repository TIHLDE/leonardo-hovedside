import type { Root } from "mdast";
import type { Directives, TextDirective } from "mdast-util-directive";
import type { Plugin } from "unified";
import { SKIP, visit } from "unist-util-visit";

import type { DirectiveRegistry } from "../directive";

const ATTRS_PROP = "dataTihldeAttrs";

export function tagFor(name: string): string {
    return `tihlde-${name}`;
}

export const ATTRS_PROPERTY = ATTRS_PROP;

export function buildRemarkDirectivePlugin(
    registry: DirectiveRegistry,
): Plugin<[], Root> {
    return function remarkTihldeDirective() {
        return (tree) => {
            visit(tree, (node, index, parent) => {
                if (
                    node.type !== "containerDirective" &&
                    node.type !== "leafDirective" &&
                    node.type !== "textDirective"
                ) {
                    return;
                }
                const directive = node as Directives;
                if (!registry.has(directive.name)) {
                    if (
                        directive.type === "textDirective" &&
                        parent &&
                        typeof index === "number"
                    ) {
                        const inline = directive as TextDirective;
                        parent.children.splice(
                            index,
                            1,
                            {
                                type: "text",
                                value: `:${inline.name}`,
                            },
                            ...inline.children,
                        );
                        return [SKIP, index];
                    }
                    return;
                }

                const data = (directive.data ??= {});
                data.hName = tagFor(directive.name);
                data.hProperties = {
                    [ATTRS_PROP]: JSON.stringify(directive.attributes ?? {}),
                };
            });
        };
    };
}
