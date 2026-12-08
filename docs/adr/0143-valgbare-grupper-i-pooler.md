# 0143. Bare noen gruppetyper kan brukes i en pool, og interessegrupper bare på egne arrangementer

Status: godtatt

Hvilke grupper som kan brukes i en pool, sjekkes mot databasen i tillegg til i skjemaet. Før endte en ukjent slug som en 500 med fremmednøkkelfeil. Nå gir det 400.

- Interessegrupper kan bare brukes når gruppen selv arrangerer, og da alene, uten klassetrinn. Ingen andre kan prioritere medlemmene deres.
- `PRIVATE` (bøtelag) kan ikke velges, for det angår ingen andre. `STUDYYEAR` (kullgrupper) kan heller ikke velges. Den er erstattet av det rullerende klassetrinnet, og en kullgruppe ville låst poolen til ett bestemt kull.
- Arrangøren valideres slik den blir _etter_ oppdateringen. Flyttes arrangementet til en annen gruppe, kan en pool som var lovlig plutselig bli ugyldig.
- `group.type` er fritekst med store bokstaver fra Lepton, ikke enum-en `org_group_type`. Sammenlign derfor uten å skille mellom store og små bokstaver.

Kode: `apps/api/src/lib/event/validate-priority-pools.ts` (`SELECTABLE_GROUP_TYPES`, `validatePriorityPools`), `apps/api/src/routes/event/create.ts`, `apps/api/src/routes/event/update.ts`

## Konsekvenser

- Regler for master: «4. klasse» finnes ikke uten studieprogram, og en master kan bare velges som 4. eller 5. klasse. TIHLDE-spesifikt: vurder å fjerne (avhenger av at studieprogrammene er bachelor + toårig master; Leonardo/industridesign kan ha en annen struktur).
