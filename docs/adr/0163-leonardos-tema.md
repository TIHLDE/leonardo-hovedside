# 0163. Leonardos tema: kremhvit flate, blå hovedfarge og ingen mørk modus

Status: godtatt

Fargene, fonten og hjørnene kommer fra Leonardos Figma-fil (siden «Logo og farger» og forsiden i «nettside førsteutkast»). Paletten har fire merkefarger, blå, rosa, oransje og lilla, hver med lys, original og mørk tone, i tillegg til kremhvit bakgrunn (`paper`) og nesten svart tekst (`ink`). Blå har fire trinn fordi Figma bruker dem i header (600), lenker (700) og bunnfelt (800).

Rollene er valgt etter målt kontrast (WCAG 2) mot `paper`:

- `primary` er blå 600 (4,9:1 med kremhvit tekst), samme som headeren.
- `link` er blå 700 (7,1:1), fordi blå 500 bare gir 3,4:1.
- `highlight` er rosa 600 (5,7:1) når rosa brukes som tekst. Rosa 500 (4,0:1) og blå 500 brukes bare i store overskrifter, der kravet er 3:1.
- Oransje 500 gir 2,8:1 og brukes aldri til tekst på `paper`. Den passer som flate med `ink` oppå (6,8:1).
- `muted-foreground` er en grå med 5,9:1.
- `destructive` er fortsatt rød, fordi ingen av merkefargene betyr feil.

Figma har ikke mørk modus, så `.dark`-blokken er fjernet. `dark:`-klassene i komponentene står igjen og gjør ingenting før noen setter `.dark`.

Figma har skarpe hjørner på kort, header og logo, så `--radius` er 0. Pilleknapper bruker `rounded-pill`.

Fonten er Helvetica, med Arial som reserve, og Courier for Overhørt. Helvetica er ikke en webfont vi kan laste fritt. Den vises der systemet har den, og ellers vises Arial. Store overskrifter bruker `text-display`: fet, skrå, store bokstaver og en forskjøvet skygge i mørkere tone, satt med `--display-shadow`.

Erstatter [ADR-0002](0002-tema-tokens.md) (den gamle paletten) og [ADR-0006](0006-hero-animasjon.md) (bølgene, som er fjernet).

Kode: `packages/ui/src/styles.css`, `packages/email/src/components/theme.ts`, `docs/design-system.md`
