# 0113. Botsummer teller bare nåværende medlemmer, og botbilder er private

Status: godtatt

**Summer.** En bot har nøyaktig én status, så bøttene er gjensidig utelukkende (i Lepton var `payed` og `approved` to boolske felt, og en betalt-men-ikke-godkjent bot ble telt to ganger). `rejected` telles ikke. Ubetalte summer teller bare folk som fortsatt er medlem, slik at gruppetotalen er lik det per-medlem-lista summerer til; betalte bøter er historikk og teller uansett. Per-medlem-lista drives av medlemstabellen, så de uten bøter vises med 0. Uten statusfilter teller bare aktive (uoppgjorte) bøter. Lista sorteres på antall og så navn, så paginering ikke hopper over rader.

**Antall.** Negativt antall er lov (motpost, og varselet formuleres ikke som en ny bot), og 0 er en advarsel som ikke teller i summene. Batch-oppdatering hopper over rader som allerede har målstatusen, så `approvedAt`/`paidAt` peker på da boten faktisk ble avgjort.

**Paragrafnummer.** `numeric(4,2)` kommer som «3.10» fra en direkte select, men som «3.1» via Drizzles JSON-relasjoner. `serializeFineLaw` formaterer likt overalt.

**Bilder.** Botbilder er private (de viser hvem som ble bøtelagt for hva), serveres med `Cache-Control: private, no-store` fordi tilgangen følger medlemskap, og alle avslag gir 404, ikke 403, så en utenforstående ikke får bekreftet at boten finnes. Ved sletting av gruppe slettes bøtene for hånd først, fordi en cascade ville tatt med URL-ene og ingen andre frigjør filene. Bildeslettingen ventes ikke på (åtte kall per bilde).

Kode: `apps/api/src/routes/groups/fines/statistics.ts`, `users.ts`, `batch.ts`, `schema.ts` (fineStatisticsSchema), `serialize.ts` (serializeFineLaw), `image.ts`, `apps/api/src/routes/groups/delete.ts`, `apps/api/src/routes/groups/archive.ts`

TIHLDE-spesifikt: vurder å fjerne.
