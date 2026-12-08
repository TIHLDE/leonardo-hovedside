import { Extension } from "@tiptap/core";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { EditorState, Transaction } from "@tiptap/pm/state";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { EditorView } from "@tiptap/pm/view";

import { loadSpeller, type Speller } from "./speller";

const spellcheckKey = new PluginKey<DecorationSet>("norsk-stavekontroll");

const WORD_PATTERN = /[\p{L}][\p{L}'’-]*/gu;

export type Misspelling = {
    word: string;
    from: number;
    to: number;
};

export type SpellcheckSelection = Misspelling & {
    suggestions: string[];
    rect: { top: number; bottom: number; left: number; right: number };
};

export type SpellcheckOptions = {
    onSelect?: (selection: SpellcheckSelection | null) => void;
};

function shouldSkip(word: string): boolean {
    if (word.length < 3) return true;
    if (word === word.toUpperCase()) return true;
    return false;
}

function forEachMisspelling(
    doc: ProseMirrorNode,
    speller: Speller,
    visit: (misspelling: Misspelling) => void,
) {
    doc.descendants((node, position) => {
        if (!node.isText || !node.text) return;

        for (const match of node.text.matchAll(WORD_PATTERN)) {
            const word = match[0];
            if (match.index === undefined || shouldSkip(word)) continue;
            if (!speller.isMisspelled(word)) continue;

            const from = position + match.index;
            visit({ word, from, to: from + word.length });
        }
    });
}

function buildDecorations(doc: ProseMirrorNode, speller: Speller) {
    const decorations: Decoration[] = [];

    forEachMisspelling(doc, speller, ({ word, from, to }) => {
        decorations.push(
            Decoration.inline(from, to, {
                class: "spelling-error",
                title: `«${word}» står ikke i ordboka. Klikk for forslag.`,
            }),
        );
    });

    return DecorationSet.create(doc, decorations);
}

function misspellingAt(
    doc: ProseMirrorNode,
    speller: Speller,
    position: number,
): Misspelling | null {
    let found: Misspelling | null = null;
    forEachMisspelling(doc, speller, (misspelling) => {
        if (found) return;
        if (position >= misspelling.from && position <= misspelling.to) {
            found = misspelling;
        }
    });
    return found;
}

function describe(
    view: EditorView,
    speller: Speller,
    misspelling: Misspelling,
): SpellcheckSelection {
    const start = view.coordsAtPos(misspelling.from);
    const end = view.coordsAtPos(misspelling.to);

    return {
        ...misspelling,
        suggestions: speller.suggest(misspelling.word),
        rect: {
            top: Math.min(start.top, end.top),
            bottom: Math.max(start.bottom, end.bottom),
            left: Math.min(start.left, end.left),
            right: Math.max(start.right, end.right),
        },
    };
}

export const NorwegianSpellcheck = Extension.create<SpellcheckOptions>({
    name: "norwegianSpellcheck",

    addOptions() {
        return { onSelect: undefined };
    },

    addProseMirrorPlugins() {
        let speller: Speller | null = null;
        const options = this.options;

        function report(view: EditorView, position: number): boolean {
            const { onSelect } = options;
            if (!onSelect) return false;

            const misspelling = speller
                ? misspellingAt(view.state.doc, speller, position)
                : null;

            if (!misspelling || !speller) {
                onSelect(null);
                return false;
            }

            onSelect(describe(view, speller, misspelling));
            return true;
        }

        return [
            new Plugin<DecorationSet>({
                key: spellcheckKey,

                view(editorView) {
                    let cancelled = false;

                    void loadSpeller().then((loaded) => {
                        if (cancelled || !loaded) return;
                        speller = loaded;
                        editorView.dispatch(
                            editorView.state.tr.setMeta(spellcheckKey, true),
                        );
                    });

                    return {
                        destroy() {
                            cancelled = true;
                        },
                    };
                },

                state: {
                    init(_, state: EditorState) {
                        return speller
                            ? buildDecorations(state.doc, speller)
                            : DecorationSet.empty;
                    },
                    apply(
                        transaction: Transaction,
                        current: DecorationSet,
                    ): DecorationSet {
                        if (!speller) return DecorationSet.empty;

                        if (
                            !transaction.docChanged &&
                            !transaction.getMeta(spellcheckKey)
                        ) {
                            return current.map(
                                transaction.mapping,
                                transaction.doc,
                            );
                        }

                        return buildDecorations(transaction.doc, speller);
                    },
                },

                props: {
                    decorations(state) {
                        return spellcheckKey.getState(state);
                    },

                    handleClick(view, position) {
                        report(view, position);
                        return false;
                    },

                    handleDOMEvents: {
                        contextmenu(view, event) {
                            const position = view.posAtCoords({
                                left: event.clientX,
                                top: event.clientY,
                            });
                            if (!position) return false;
                            if (!report(view, position.pos)) return false;
                            event.preventDefault();
                            return true;
                        },
                    },
                },
            }),
        ];
    },
});
