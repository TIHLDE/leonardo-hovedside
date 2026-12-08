# 0001. `@leonardo/ui` eier alt utseende, appen bare layout

Status: godtatt

Appen får bare sette layout og avstand på komponenter fra `@leonardo/ui`. Alle visuelle valg – typografi, animasjon, hover på kort, faste farger – ligger derfor i UI-pakken, ofte styrt av `data-slot` i `styles.css` i stedet for klasser. Slik blir standarden riktig uten at appen må melde seg på, og regelen kan håndheves med `@shadcn/lint`. Alternativet var å la appen style fritt, som ga mange ulike varianter av samme ting.

## Konsekvenser

- `MarkdownContent` eier `prose`-valgene, `Reveal`/`Stagger` eier animasjonen, og kort med lenke får hover-løft via `:is(a, button)[data-slot="card"]` uten opt-in.
- Regelen håndheves med `@shadcn/lint` i `apps/web/.oxlintrc.json`.

Kode: `packages/ui/src/components/complex/markdown/markdown-content.tsx` (MarkdownContent), `packages/ui/src/components/ui/motion.tsx` (Reveal, Stagger), `packages/ui/src/styles.css` (`[data-slot="card"]`)
