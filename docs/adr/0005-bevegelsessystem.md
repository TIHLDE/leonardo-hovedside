# 0005. Ett sett easing-tokens og inngangsanimasjon via data-slot

Status: godtatt

Alle overganger og animasjoner bruker samme kurver (`--ease-out` = `cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-in-out`, `--ease-drawer`), og standard overgang og tw-animate-css sine `enter`/`exit` er satt til `--ease-out`. Inngangsanimasjon finnes bare via `<Reveal>` og `<Stagger>`, som setter `data-slot`; selve timingen ligger i `styles.css`. Alternativet var kurver per komponent, som ga et rotete inntrykk.

## Feller

- Easing-tokenene må stå i `@theme static`. Ellers fjerner Tailwind tokens ingen bruker, og `--ease-in-out` ble stille en tom streng.
- Inngangen bruker `animation-fill-mode: backwards`, ikke `both`. `both` lar `transform` bli stående, og et transformert element blir containing block for `position: fixed`-barn for alltid.
- Stagger er 40 ms per barn, maks 5 steg (200 ms). Taket bestemmer også hvor lenge en «last inn mer»-bunke er usynlig. Hvert barn får eksplisitt indeks fordi `--reveal-index` arves til nøstede `Stagger`.
- `prefers-reduced-motion` nuller både varighet og _forsinkelse_; ellers står de siste kortene blanke under stagger-forsinkelsen.

Kode: `packages/ui/src/styles.css` (`@theme static`, `reveal-in`, `[data-slot="stagger"]`, reduced motion), `packages/ui/src/components/ui/motion.tsx` (Reveal, Stagger)
