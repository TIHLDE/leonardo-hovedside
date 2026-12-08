# 0027. Tabellnavn må være unike også før prefikset legges på

Status: godtatt

De fleste skjemafilene bruker `pgTableCreator` med et prefiks per domene (`org_`, `event_`, `gallery_` …). Prefikset legges bare på når koden kjører. På typenivå heter tabellen fortsatt det korte navnet. To tabeller med samme korte navn i ulike filer, for eksempel `feedback` og `event`s `feedback`, kolliderer derfor i typene. Da slutter Drizzle stille å forstå relasjonene for hele skjemaet. Der et kort navn ville kollidert, skrives hele tabellnavnet med vanlig `pgTable` (se `application.ts` og `feedback.ts`).

Kode: `packages/db/src/schema/application.ts`, `packages/db/src/schema/feedback.ts`, prefiksene i resten av `packages/db/src/schema/*.ts`

## Konsekvenser

Før du legger til en tabell med `pgTableCreator`, sjekk at det korte navnet ikke finnes i en annen skjemafil.
