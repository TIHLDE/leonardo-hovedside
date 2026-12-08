# 0043. Engangsskript mot produksjon: bare lesing, egen tilkobling og persondata av som standard

Status: godtatt

Skript som skal pekes mot produksjon, skrives slik at de bare leser. Det gjelder også S3: `orphaned-assets-report.ts` lager sin egen S3-klient som bare sender `ListObjectsV2`, fordi `createStorageClient` kan lage en bøtte. Skriptene bruker `createDb` med `DISABLED_TIMEOUTS`, fordi de ellers ville truffet `statement_timeout` som API-et bruker. Data som kan peke på personer (e-postlister, asset-nøkler med filnavn), skrives bare ut med et eget flagg. Backfill-skript har dry-run som standard (`--apply` skriver), og de er idempotente: de erstatter bare `NULL`.

Kode: `apps/api/src/scripts/orphaned-assets-report.ts`, `apps/api/src/scripts/fines-eligibility-report.ts`, `apps/api/src/db/backfill-study-start-year.ts`
