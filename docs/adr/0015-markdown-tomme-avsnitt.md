# 0015. Tomme avsnitt blir et lite mellomrom, ikke et helt avsnitt

Status: godtatt

Et tomt avsnitt (to enter i editoren, eller et avsnitt med bare nbsp i gammelt innhold) betyr «litt ekstra luft». Som vanlig avsnitt gir det et hull på rundt 50 px. Vi gjør det om til et tomt avsnitt merket `data-spacer`, som `MarkdownContent` gir fast høyde `h-2`. Markdown har ingen skrivemåte for et tomt avsnitt, så editoren lagrer det som et avsnitt med nbsp, og parseren gjør det tilbake.

## Regler

- Tomme avsnitt først eller sist i et element kastes (bare polstring).
- Et tomt avsnitt rett etter en overskrift kastes; overskriften har egen avstand.
- To eller flere blanke linjer på rad i kilden (tekst fra vanlige tekstfelt) gir også et mellomrom. Det leses fra linjenumrene i mdast, ikke fra teksten.
- Usynlige tegn (nbsp, zero-width space, BOM) og linjeskift skrelles av kantene av hvert avsnitt, i lag, men aldri inne i teksten.

Kode: `packages/ui/src/components/complex/markdown/internal/remark-spacer-paragraph.ts` (remarkSpacerParagraphs, insertGapSpacers, trimEdges), `internal/pm-to-mdast.ts`, `markdown-content.tsx`
