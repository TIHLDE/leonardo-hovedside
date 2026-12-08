# 0012. Rik editor lagrer markdown, og editor og visning deler én parser

Status: godtatt

Innhold lagres som markdown. Editoren (Tiptap) går via mdast begge veier: markdown → mdast → Tiptap-JSON ved lasting, og tilbake ved lagring. Editoren og `<MarkdownView>` bruker samme remark-plugins (gfm, breaks, direktiver, rå-HTML-rydding, tomme avsnitt), så forfatteren ser det samme som leseren. Alternativet, å lagre Tiptap-JSON eller HTML, ville låst innholdet til editoren og gjort det vanskelig å vise trygt.

## Feller

- `parseMarkdown` må bruke `runSync(parse(...))`. `parse()` alene kjører ikke transformene (remarkBreaks, tomme avsnitt), og da ser editoren et annet tre enn visningen.
- `remarkBreaks` er på: ett linjeskift er et linjeskift. Innhold skrevet i vanlige tekstfelt forventer det.
- Stringify-valgene (`bullet: "-"`, `emphasis: "*"`, `listItemIndent: "one"` osv.) bestemmer lagret format. Endres de, endres all tekst ved neste lagring.
- Ukjente direktiver blir et avsnitt med plassholder i editoren; rundturen er best-effort, ikke tapsfri.

Kode: `packages/ui/src/components/complex/markdown/internal/pipeline.ts` (parseMarkdown, createStringifier), `internal/mdast-to-pm.ts` (mdastToTiptap), `internal/pm-to-mdast.ts` (tiptapToMdast), `markdown-view.tsx`
