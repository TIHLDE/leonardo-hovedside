# 0041. Seed-backfills kjøres ved hver oppstart og fyller bare inn det som mangler

Status: godtatt

Seeden stopper helt så snart databasen har innhold, og innsettingene bruker `onConflictDoNothing`. Et miljø som ble seedet før en permission, en rolle, en institusjon eller et gruppefelt fantes, ville derfor aldri fått det. Løsningen er egne backfill-steg som kjøres ved _hver_ oppstart. De legger bare til. De skriver aldri over og fjerner aldri noe som er gitt for hånd i admin. `backfillGroupData` fyller bare en _tom_ liste. Kommentaren der sier at en liste noen har tømt med vilje, får være i fred, men koden fyller den igjen ved neste oppstart. Det må avklares før kommentaren slettes (se [oppfølgingslista](../oppfolging.md)). Allergiene bruker upsert i stedet for «hopp over», fordi radene fantes før `curated` ble innført.

Kode: `apps/api/src/db/seed/index.ts` (`runBackfills`), `apps/api/src/db/seed/rbac.ts` (`backfillRolePermissions`), `apps/api/src/db/seed/org.ts` (`backfillGroupData`, `backfillInstitutes`, `syncHsPositions`), `apps/api/src/db/seed/user.ts`

## Konsekvenser

Produksjon kjører ikke seed (`SEED_DB`). Det som må være i produksjon, trenger også en migrering.
