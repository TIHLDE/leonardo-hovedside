# 0007. Feller i Base UI-komponentene

Status: godtatt

Komponentene bygger på Base UI, ikke Radix. Disse valgene ser rare ut, men hver retter en konkret feil.

- `Button` med lenke (`href` eller TanStack `to`) rendres ikke gjennom Base UI-knappen; lenken låner bare stilen. Ellers får den `role="button"` og skjules som lenke for skjermlesere. Andre ikke-`<button>`-elementer får `nativeButton` utledet automatisk.
- `AvatarCropper` og `AvatarPicker` tar `controlRef`, ikke `ref`: JSX-transformen appen bygges med plukker ut `ref` før komponenten ser den.
- `NumberField` må få `locale`, ellers blir «491,30» til 49 130 i en engelsk nettleser.
- `Progress` formaterer `aria-valuetext` selv. Base UI bruker `Intl.NumberFormat` med standardlokale, og server og klient skrev «40%» og «40 %» – hydreringsfeil på hver framdriftslinje.
- Accordion og collapsible animerer høyde med Base UI sin `--accordion-panel-height`/`--collapsible-panel-height`. tw-animate-css sine keyframes er laget for Radix og gir `height: auto`, som ikke kan animeres.
- `Autocomplete` er egen komponent fordi `Combobox` tømmer feltet når ingen verdi er valgt; fritekst forsvant når lista lukket seg.
- Tooltip-pilen er barn av popupen, ikke søsken, ellers blir den stående etter at boksen er borte.

Kode: `packages/ui/src/components/ui/button.tsx` (isLinkRender, isNativeButtonRender), `avatar-cropper.tsx`, `avatar-picker.tsx`, `number-field.tsx`, `progress.tsx` (progressAriaValueText), `accordion.tsx`, `collapsible.tsx`, `autocomplete.tsx`, `tooltip.tsx`
