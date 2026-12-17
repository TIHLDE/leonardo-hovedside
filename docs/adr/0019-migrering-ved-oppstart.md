# 0019. Containeren migrerer databasen før API-et starter

Status: godtatt

Deploy-pipelinen sender bare ut et nytt image og rører aldri databasen; ingenting i pipelinen migrerer for oss. Containeren kjører `migrate.js && index.js` (ENTRYPOINT i Dockerfile): migreringen er ferdig før ny kode svarer på én forespørsel, og feiler den, starter ikke API-et mot et skjema det ikke passer med. Det er dette som gjør enum- og skjemaendringer trygge. Vi valgte bort å migrere fra inne i appen, fordi en halvveis migrering da kunne latt serveren gå videre. Migreringsmappen er `./drizzle`, altså der Dockerfile kopierer `packages/db/drizzle`.

Lokalt synkroniseres skjemaet med `db:push`, ikke med migreringer, og produksjon kjører aldri seed. Data som må finnes i produksjon, må derfor ligge i en migrering. Lokalt må samme data ligge i seed, ellers mangler det i dev (se `seed/org.ts`, gruppen som ble laget av migrering 0070/0071).

Migreringshistorikken er slått sammen til en baseline. `packages/db/scripts/compare-baseline.sh` beviser at migreringene bygger samme skjema som en produksjonsdump. Det gjøres i en Postgres-container som kastes etterpå, og produksjon blir ikke rørt.

Kode: `infra/docker/Dockerfile` (ENTRYPOINT), `.github/workflows/deploy.yml`, `apps/api/src/migrate.ts` (`MIGRATIONS_FOLDER`), `packages/db/scripts/compare-baseline.sh`, `apps/api/src/db/seed/org.ts`

## Konsekvenser

- «Deploy: success» betyr ikke at migreringen har kjørt. Den kjører når ny container starter, minutter senere. Sjekk databasen.
- Et skript som må kjøre etter en migrering (f.eks. backfill av en ny enum-verdi) kan ikke kjøres før ny container er oppe.
- Rollback ruller ikke tilbake migreringer. Bare additive endringer er trygge å rulle tilbake over.
- `compare-baseline.sh` fjerner `\restrict`- og `\unrestrict`-linjene før sammenligningen, fordi tokenene er nye for hver dump.
- En dump laget med `pg_dump -n public` lager selv `public`-skjemaet, så skriptet sletter det tomme skjemaet i containeren før gjenopprettingen.
