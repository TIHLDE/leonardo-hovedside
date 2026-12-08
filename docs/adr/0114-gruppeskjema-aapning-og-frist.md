# 0114. Bryteren «åpent for svar» er hovedbryter, og tidspunktene kan bare snevre den inn

Status: godtatt

Et gruppeskjema har bryteren `isOpenForSubmissions` og to valgfrie tidspunkter: `opensAt` (åpner da) og `closesAt` (svarfrist). Skjemaet tar imot svar bare når bryteren er på, `opensAt` har passert og `closesAt` ikke har det, og gruppa ikke er arkivert.

De tre feltene avgjøres samlet når raden skrives (`resolveScheduledOpenState`), så meningsløse kombinasjoner ikke kan lagres:

- Å sette et tidspunkt slår bryteren på, også om bryteren ble sendt som av i samme forespørsel. Slik kan et stengt skjema planlegges uten å åpnes med en gang.
- Å slå av bryteren uten tidspunkt fjerner planleggingen. Ellers ville et skjema man nettopp stengte, åpnet seg selv igjen.
- Å slå på bryteren igjen etter at fristen har gått ut, fjerner fristen.

En frist før åpningen avvises, og sjekkes mot tilstanden slik den blir etter lagring (en PATCH kan sette bare ett av tidspunktene). Ved opprettelse avgjøres dette før skjemaraden skrives, ellers blir en foreldreløs `form`-rad liggende igjen. Svar-API-et rapporterer `is_open_for_submissions` som «kan jeg svare nå», mens gruppeskjema-lista returnerer bryteren som lagret.

Kode: `apps/api/src/lib/form/service.ts` (isGroupFormOpen, resolveScheduledOpenState, effectiveSchedule), `apps/api/src/lib/form/exceptions.ts` (FormScheduleOutOfOrderException), `apps/api/src/routes/form/update.ts`, `apps/api/src/routes/groups/form/create.ts`, `apps/api/src/routes/form/get.ts`

## Konsekvenser

`is_open_for_submissions` betyr to ulike ting i `routes/form/schema.ts` og `routes/groups/schema.ts`. Se navneforslaget i [oppfølgingslista](../oppfolging.md).
