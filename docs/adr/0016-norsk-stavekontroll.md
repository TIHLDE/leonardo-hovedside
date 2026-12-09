# 0016. Egen norsk stavekontroll i editoren i stedet for nettleserens

Status: godtatt

Nettleserens stavekontroll krever at hver bruker har lagt til norsk selv, og Grammarly slår den av på felt den kobler seg på (og retter bare engelsk). Skrivefeil i arrangementer og nyheter ble derfor aldri fanget. Editoren har sin egen stavekontroll med nspell og en norsk ordbok, og setter `data-gramm="false"` for å holde Grammarly unna. Ordboka er 5,3 MB og lastes først når noen åpner en editor. Feiler lastingen, faller vi tilbake på nettleserens kontroll.

## Konsekvenser

- Norsk lager sammensatte ord fritt. Sammensetninger av kjente ord (min. 3 tegn per del, med bindebokstav s/e) godtas, ellers lærer folk å overse strekene.
- Ord med versaler eller tall hoppes over (forkortelser, navn).
- Ordboka hentes fra `/dictionaries/nb`. `apps/web/vite.config.ts` legger filene fra pakken `dictionary-nb` der, både i dev og i bygget.
- `CUSTOM_WORDS` er ord som hører til Leonardo (Leonardo, TheSign, Overhørt, industridesign …).

Kode: `packages/ui/src/components/complex/markdown/internal/speller.ts` (loadSpeller, isCompound, CUSTOM_WORDS), `internal/spellcheck-extension.ts` (NorwegianSpellcheck, shouldSkip), `rich-editor.tsx`, `packages/ui/src/components/ui/textarea.tsx`
