# 0004. Globale CSS-regler som ser overflødige ut, men ikke er det

Status: godtatt

Noen regler i `styles.css` løser feil på tvers av hele appen og blir lett «ryddet bort».

- `cursor: pointer` på knapper, roller og `label[for]` ligger i base-laget. Tailwind v4 fjernet nettleserens standard. Base-laget gjør at `cursor-*`-klasser i komponenter fortsatt vinner; deaktivert tilstand står sist.
- `overflow-wrap: anywhere` på `body` (ikke `break-word`): bare `anywhere` påvirker min-content-bredden, så ett langt ord (e-post, URL) ikke gjør siden bredere enn mobilskjermen. Korte faste etiketter kan overstyre med `wrap-normal`.
- `html { overflow-x: clip }`, ikke `hidden`: `hidden` lager en scroll-container og knekker `position: sticky`. `scrollbar-gutter: stable` hindrer sidehopp mellom korte og lange sider.
- Egne `:hover`-regler må ligge i `@media (hover: hover)`, ellers henger hover igjen etter trykk på mobil.
- Hover-skygge på kort settes via `--tw-shadow`, ikke `box-shadow`, så `ring-1` ikke forsvinner.
- Autofyll-regelen ligger utenfor `@layer` og tar med ring-variablene, ellers vinner fokusringen og feltet blir blått i Chrome (issue #669). `:autofill` og `:-webkit-autofill` står i hver sin blokk med vilje: en ukjent selektor forkaster hele regelen.

Kode: `packages/ui/src/styles.css` (`@layer base`, `[data-slot="card"]`, autofyll-blokkene), `packages/ui/src/components/ui/bottom-bar.tsx` (`wrap-normal`), `dialog.tsx` (`wrap-anywhere`)
