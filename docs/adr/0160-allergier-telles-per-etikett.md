# 0160. Allergier grupperes etter navnet som vises, ikke etter slug

Status: godtatt

Lepton-importen lot det ligge igjen flere rader i allergikatalogen med samme navn, men ulik slug (`peanotter` og `peanøtter`). Ble de gruppert på slug, fikk kjøkkenet samme allergi to ganger. Derfor grupperes allergiene på navnet, med normaliserte mellomrom og små bokstaver. Hver person telles én gang per allergi. Samme regel slår også sammen et valg fra katalogen med det samme skrevet inn for hånd. Bare de som har plass telles med, ikke de på ventelista eller de som har meldt seg av.

Kode: `apps/api/src/routes/event/allergy/list.ts` (`summaryKey`, `dedupeByLabel`)

TIHLDE-spesifikt: vurder å fjerne (problemet kommer fra Lepton-data. Grupperingen på navn skader ikke, men trengs kanskje ikke i en ny database).
