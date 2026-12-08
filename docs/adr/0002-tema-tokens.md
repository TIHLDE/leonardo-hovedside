# 0002. Farger er tema-tokens med målt kontrast, og lenker har egen token

Status: erstattet av ADR-0163

All farge går via CSS-variabler i `styles.css` (lys og `.dark`), eksponert til Tailwind med `@theme inline`. Lenker har egen `--link`-token selv om den er lik `--primary` i lys modus, fordi primærfargen er for mørk som tynn tekst i mørk modus. Kontrasten (WCAG 2) er målt for de faktiske parene og står ved hver verdi; endres en farge, må den måles på nytt. `.prose` mappes til de samme tokenene og ligger utenfor lag, så den slår pluginens standard.

Fargeverdiene er byttet ut med Leonardos tema i [ADR-0163](0163-leonardos-tema.md). Prinsippene (egen `--link` og målt kontrast) gjelder fortsatt.

Kode: `packages/ui/src/styles.css` (`:root`, `.dark`, `@theme inline`, `.prose`), `packages/ui/src/components/ui/tabs.tsx` (`dark:bg-popover`)
