# 0014. Rå HTML i markdown gjøres om til ekte noder, resten kastes

Status: godtatt

TIHLDE-spesifikt: vurder å fjerne (gjelder innhold migrert fra Lepton; Leonardo har ikke det innholdet. Sikkerhetsregelen under må beholdes om pluginen blir).

Innhold fra Lepton hadde rå HTML: bildegallerier i `<div>`, `<br>` og `<iframe>` med PDF-er. react-markdown viser det som kildekode. En egen remark-plugin plukker ut det som er innhold: `<br>` → linjeskift, `<img>` → bilde, `<iframe>` → lenke til adressen. Flere bilder i samme blokk blir et galleridirektiv hvis registeret har `gallery`. Alt annet forsvinner, men teksten mellom taggene blir stående. Innholdet i `script`, `style`, `template` og `noscript` vises aldri. Vilkårlig HTML slipper aldri gjennom, og bare http(s) og relative adresser godtas, så det finnes ingen vei inn for skript.

Må kjøre før direktiv-pluginen, fordi galleriet blir et direktiv. Editoren trenger Image-noden av samme grunn, ellers forsvinner innholdet ved lasting.

Kode: `packages/ui/src/components/complex/markdown/internal/remark-raw-html.ts` (buildRemarkRawHtmlPlugin, safeUrl, GALLERY_DIRECTIVE), `internal/tiptap-extensions.ts` (Image)
