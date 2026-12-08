# 0022. Integrasjonstester kjører på PGlite i minnet, én database per worker, som tømmes før hver test

Status: godtatt

Testene kjører uten Docker: PGlite i minnet, og cache, kø, lagring og e-post er falske tjenester i minnet. Alternativet var Testcontainers med ekte Postgres.

- **Baseline fra migreringene caches i tmpdir.** Den bygges én gang per migreringssett. Nøkkelen er en hash av alle `migration.sql` pluss `PGLITE_BASELINE_CACHE_VERSION`. Filen skrives til en midlertidig fil og flyttes på plass med `rename`, så parallelle workere ikke leser en halvskrevet fil.
- **Én PGlite per worker.** Det tar rundt 700 ms å starte en, og å gjøre det per test var mesteparten av kjøretiden. Å tømme koster under 100 ms. Før _hver_ test kjøres `TRUNCATE` på alle tabeller, og alle sekvenser settes tilbake, så id-ene blir forutsigbare. Tømmingen skjer _før_ testen og ikke etter, så skrivinger som en forrige test lot henge, også blir borte.
- **Metoder som en test har lappet på** den delte PGlite-instansen (spørringstellere), settes tilbake etter testen, også når testen feilet.
- **Vitest:** `maxWorkers` er halvparten av kjernene, fordi hver worker bruker rundt 500 MB (`MAX_TEST_WORKERS` overstyrer). `testTimeout` er 15 s fordi første test i en worker også starter PGlite. `@leonardo/*` er inlinet.
- **Testkonteksten** bruker in-memory cache, kø, e-post og lagring, og `DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM: true` for raske passord-hasher. Den må aldri brukes utenfor tester.

Kode: `apps/api/src/test/config/integration/index.ts` (`integrationTest`, `createWorkerDatabase`, `getMigratedBaselinePath`, `snapshotMethods`), `apps/api/vitest.config.ts`, `apps/api/src/lib/ctx.ts` (`createTestAppContext`)

## Konsekvenser

- Databasen starter tom, uten seed-data. Roller som `member`/`alumni` må legges inn i testen selv.
- Ruter må bruke `c.get("ctx").db`, ellers treffer de ikke testdatabasen.
- Øk `PGLITE_BASELINE_CACHE_VERSION` når oppsettet endres uten at migreringene gjør det.
- Testene kjører migreringene, ikke `db:push`. En skjemaendring uten migrering feiler derfor i testene.
