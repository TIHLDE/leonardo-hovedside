# 0010. Alle bildeformater på nettsiden er definert ett sted

Status: godtatt

Formatet et bilde vises i (21:9, 16:9, portrett, kvadrat, naturlig) står i `IMAGE_PRESETS`. Både de offentlige kortene og forhåndsvisningen i admin leser derfra, så det redaktøren ser er samme utsnitt som besøkende ser – fordi det er samme kode, ikke to klasselister som tilfeldigvis er like. `aspectClassName` må være en bokstavelig Tailwind-klasse: Tailwind leser fila, og en beregnet streng gir ingen CSS.

TIHLDE-spesifikt: vurder å fjerne begrunnelsen for 21:9. Gamle Kvark beskar alle arrangement-, nyhets- og stillingsbilder til 21:9 før lagring, så hele den migrerte katalogen er 21:9. Leonardo har ikke den katalogen og kan velge fritt.

Kode: `packages/ui/src/components/ui/image-preset.tsx` (IMAGE_PRESETS, ImagePresetFrame), `image-dropzone.tsx` (preset)
