# 0162. Bare utlegg kan sendes inn foreløpig

Status: godtatt

Leonardo trenger foreløpig bare søknad om refusjon av utlegg. Rutene for støtte, idrettsstøtte og sak til styret er koblet fra i `apps/api/src/routes/application/index.ts` og gir 404, men tabellene, skjemaene, PDF-ene og opprett-funksjonene i `create.ts` står igjen. Skal en type åpnes, legges ruten tilbake i `index.ts`, og mottakerne i `recipients.ts` sjekkes. Bedriftshenvendelser er et eget kontaktskjema og er ikke berørt.

Kode: `apps/api/src/routes/application/index.ts`, `apps/api/src/routes/application/create.ts`, `apps/api/src/lib/application/recipients.ts`
