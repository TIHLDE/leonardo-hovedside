# 0059. Alle utgående kall har tidsavbrudd

Status: godtatt

En tjeneste som godtar tilkoblingen og så blir stille, holder fast forespørselen, og med den en databasetilkobling. Feide-callbacken hang slik i 50 minutter og tømte poolen.

- **HTTP:** bruk `fetchWithTimeout` (standard 15 s), ikke `fetch`. Fristen gjelder også body-en, så den passer til små JSON-svar. Store nedlastinger trenger egen `timeoutMs`.
- **S3:** `requestTimeout` (120 s uten aktivitet på socketen, ikke for hele overføringen) og `connectionTimeout` (15 s). `throwOnRequestTimeout: true` er det som faktisk virker. Uten den logger SDK-en bare at tiden er ute, og venter videre. Dette er testet mot en socket som aldri svarer. SDK-en prøver på nytt opptil tre ganger, så det tar minutter, men ikke uendelig lenge.
- **`createStorageClient` kan lage bøtta** (`ensureBucketExists`). Et skript som bare skal lese fra produksjon, må lage sin egen S3-klient.

Kode: `packages/core/src/http.ts` (`fetchWithTimeout`, `DEFAULT_TIMEOUT_MS`), `packages/core/src/services/storage/s3.ts` (`DEFAULT_TIMEOUTS`, `ensureBucketExists`), `apps/api/src/scripts/orphaned-assets-report.ts`
