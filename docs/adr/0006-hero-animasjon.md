# 0006. Hero-bølgene animeres bare med transform

Status: erstattet av ADR-0163

TIHLDE-spesifikt: vurder å fjerne (bølgene er TIHLDE-designet; `HeroSectionBackground` lå i `apps/kvark`). Lærdommen gjelder alle store bakgrunnsanimasjoner.

Første versjon brukte SMIL med animert maske og blur i SVG. Det kan ikke kompositeres, og ga full-skjerms repaint per bilde på mobil, så menyen føltes fast. Nå er alt `transform` på egne lag, og masken er statisk. Lyset som sveiper flytter et bånd med statisk maske mens barnet flytter seg like mye tilbake; de to keyframene er inverse og må redigeres som et par. Animasjonen pauses mens mobilmenyen er åpen, styrt av draweren sin egen `data-state`, ikke `data-scroll-locked` på `body` (vaul fjerner ikke den når man navigerer bort midt i lukkingen).

Kode: `packages/ui/src/styles.css` (`hero-waves-drift`, `hero-waves-sweep`, `hero-waves-sweep-counter`, `[data-slot="hero-waves"]`)
