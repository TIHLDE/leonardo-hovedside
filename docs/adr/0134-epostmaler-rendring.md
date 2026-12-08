# 0134. E-postmaler rendres synkront, med Oslo-tid og bare inline-stiler

Status: godtatt

**Rendring.** `@react-email/render` henter `react-dom/server` med dynamisk import og leser `.default`. Under Bun er det upålitelig, og alle e-poster feilet i produksjon. Vi rendrer derfor med `renderToStaticMarkup` og legger på samme doctype selv. Det forutsetter at ingen mal suspenderer.

**Datoer.** API-et kjører i UTC, så `toLocaleDateString` daterer et kveldsarrangement til dagen før. Alle datoer i e-post går gjennom `formatOsloDate`. Hjelperen ligger i e-postpakken fordi `@leonardo/core` avhenger av den, ikke omvendt.

**Layout.** Fast 640px-kolonne med tabeller og inline-stiler, fordi det er det alle klienter støtter; den ene `<style>`-blokken er bare forbedring på små skjermer. Lange ord brytes (`overflow-wrap: anywhere`), ellers gjør en lang lenke hele e-posten bredere. Linjeskift lages med `<br>` fordi `white-space: pre-line` ikke støttes overalt. Logostørrelsen settes også i CSS fordi Apple Mail kan ignorere `width` på `<img>`. Fargene er kopiert fra `packages/ui/src/styles.css` fordi e-postklienter ikke leser CSS-variabler, og må holdes i takt for hånd. Komponentene ligger utenfor `src/template/` så forhåndsvisningen ikke lister dem som e-poster.

Kode: `packages/email/src/template/index.tsx`, `packages/email/src/date.ts` (formatOsloDate), `packages/email/src/components/layout.tsx` (breakLongWords, MultilineText, logoCell), `packages/email/src/components/theme.ts` (colors)

## Konsekvenser

`colors.brand` er fortsatt TIHLDE-blå (`#1c458a`). TIHLDE-spesifikt: vurder å fjerne (fargen, ikke mekanismen).
