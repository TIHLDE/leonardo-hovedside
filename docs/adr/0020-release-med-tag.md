# 0020. Release er en datotag på main, ikke en merge

Status: godtatt

Det finnes bare `main`. En release er en tag `<YYYY-MM-DD>.release-<n>`, laget med `bun run cut-release` (sjekker at du er på main, at treet er rent og i synk med origin, og regner ut neste nummer). Taggen trigger `deploy.yml`: bygg → push til GHCR → GitHub Release. `dev`-branchen ble fjernet fordi den ga dobbel CI-venting (~20 mot ~10 min) og en merge-strategi folk måtte lære.

## Konsekvenser

- Skriptet sjekker ikke CI; merge-commiten har ofte tester kjørende i minutter etter merge. Sjekk før du tagger.
- Imaget tagges også med release-taggen, i tillegg til `latest` og sha. Da kan serveren kjøre en bestemt release. Taggen bakes inn som `APP_VERSION` og vises på `GET /api/version`.
- Rollback: `workflow_dispatch` med `--ref <gammel tag>` bygger den gamle koden på nytt. `latest` peker da på gammel kode til neste release.
- Release-notatet bygges fra «For medlemmer»-seksjonen i hver PR. Feiler skriptet, brukes GitHubs vanlige liste, så det alltid blir en release. PR-er med bare «-» hoppes over.
- Workflowen har `cancel-in-progress: false`, og alle actions er låst til en commit-SHA.

Workflowen bygger og pusher bare imaget. Ingenting deployer det ennå. Leonardo må sette opp sin egen server.

Kode: `scripts/cut-release.ts`, `scripts/release-notes.ts` (memberNotes), `.github/workflows/deploy.yml`, `.github/pull_request_template.md`
