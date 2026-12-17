# 0021. CI: én samlejobb som påkrevd sjekk, og image bygges på hver PR

Status: godtatt

- `ci-result` er den eneste påkrevde sjekken. Matrisejobber som hoppes over rapporterer aldri shard-navnene sine, så en påkrevd sjekk på `API Tests (1/2)` ville hengt. Samlejobben kjører `if: always()` og feiler hvis en jobb feilet eller ble avbrutt.
- Produksjons-imaget bygges i CI på hver PR. Deploy bygger først når en release tagges, så en lockfil imaget avviser ville ellers først feilet i release. Det bygges på både x64 og arm64, fordi innebygde pakker kan feile på bare én plattform (ADR 0175).
- Tunge jobber hoppes over når bare `README.md` eller `scripts/**` er endret (`dorny/paths-filter` med `predicate-quantifier: every`). Lint, format, `db:check`, build og typecheck kjører alltid.
- API-testene er delt i to shards; testene i andre pakker kjører i egen jobb.
- `concurrency` avbryter eldre kjøringer på samme ref.

Kode: `.github/workflows/ci.yml` (jobs `changes`, `docker-image`, `api-tests`, `ci-result`)
