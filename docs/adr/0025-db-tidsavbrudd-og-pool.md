# 0025. Alle databasetilkoblinger har tidsavbrudd, og poolen er satt opp for vår trafikk

Status: godtatt

Postgres og `pg` venter i utgangspunktet for alltid. En gang låste én forespørsel en rad i `auth_account` i 50 minutter, poolen gikk tom, og hele API-et hang i en time. Derfor setter vi `lock_timeout`, `statement_timeout` og `idle_in_transaction_session_timeout` som libpq-oppstartsvalg (så de gjelder for alle tilkoblinger, også de som åpnes senere), og i tillegg en grense for hvor lenge man venter på en ledig tilkobling. Grensene er kortere enn Buns `idleTimeout` på 10 sekunder, for da har klienten allerede gitt opp.

Poolen har maks 25 tilkoblinger (ikke `pg` sitt standardtall 10). Postgres tillater 100 totalt, og de deles med andre tjenester på samme server. Ledige tilkoblinger holdes åpne lenger enn standarden, og noen holdes alltid åpne. En ny tilkobling koster TCP, en backend-prosess og SCRAM-innlogging, og det synes på `get-session`.

Migreringer og engangsskript skal bruke `DISABLED_TIMEOUTS`. Et `ALTER TABLE` eller en stor import kan ta minutter, og det er verre å stoppe den halvveis enn å la den bli ferdig.

Poolen har en `error`-lytter. Uten den regner Node en død tilkobling som et fatalt feilkall. Det skjedde under samme hendelse: `pg_terminate_backend` drepte hele API-prosessen.

Kode: `packages/db/src/index.ts` (`REQUEST_TIMEOUTS`, `DISABLED_TIMEOUTS`, `POOL_MAX`, `buildOptions`, `attachErrorHandler`), `apps/api/src/migrate.ts`

## Konsekvenser

- Et nytt skript eller en ny jobb som går lenge må sende inn `timeouts: DISABLED_TIMEOUTS`. Ellers stopper `statement_timeout` den.
- `createDb({ pool })` hopper over tidsavbruddene. Da må den som lager poolen sette dem selv.
