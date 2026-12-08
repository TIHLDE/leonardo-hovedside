---
name: release
description: Slipp en ny prod-release av Leonardo-hovedside ved å lage en datobasert release-tag på main. Bruk når noen sier "release", "slipp ny versjon", "deploy til prod", "ship dette", "lag en tag" eller ber om å få dagens main ut i produksjon. Dekker også hvordan man ruller tilbake til en tidligere release.
---

# Release (tag-basert)

Leonardo-hovedside har **én branch: `main`**. Ingen dev-branch, ingen merge-strategi å huske. En release er en tag.

- Alt arbeid: feature-branch → PR → `main`. CI kjører på PR-en.
- En release: en tag på `main` med formatet `<YYYY-MM-DD>.release-<n>` (f.eks. `2026-08-08.release-1`, `2026-08-08.release-2`, `2026-08-09.release-1`).
- Taggen, ikke push til main, starter [deploy.yml](.github/workflows/deploy.yml): bygg Docker-imaget → push til GHCR → publiser GitHub Release med generert changelog.
- Imaget tagges med release-taggen i tillegg til `latest` og sha. Da kan serveren kjøre en bestemt release.
- **Ingenting deployer imaget ennå.** Workflowen stopper når imaget ligger i GHCR. Å hente det og starte det på serveren er Leonardos egen jobb, og det oppsettet finnes ikke ennå.

## Slippe en release

Kjør skriptet. Ikke lag taggen for hånd:

```bash
bun run cut-release
```

Det sjekker at du står på `main`, at treet er rent, og at `main` er i synk med `origin/main`. Det regner ut neste nummer for dagen, viser hvilke commits som slippes siden forrige release, og spør før det pusher.

**Skriptet sjekker ikke CI.** Det må du gjøre selv før du tagger. Merge-commiten på `main` har ofte testene kjørende i flere minutter etter at PR-en gikk inn, og det er den commiten taggen peker på:

```bash
gh api "repos/{owner}/{repo}/commits/<sha>/check-runs" \
  --jq '[.check_runs[] | "\(.name): \(.conclusion // .status)"] | join("\n")'
```

For å se hva som ville skjedd uten å slippe noe:

```bash
bun run cut-release --dry-run
```

Etterpå: følg kjøringen og **rapporter faktisk status**, ikke bare «ferdig».

```bash
gh run list --limit 3
```

### «success» betyr bare at imaget er bygget

`deploy.yml` har to jobber, `build` og `release_notes`. Ingen av dem starter en container eller rører databasen. Migrasjonen ligger i containerens entrypoint:

```
ENTRYPOINT ["sh", "-c", "bun run ./apps/api/dist/migrate.js && bun run ./apps/api/dist/index.js"]
```

Skjemaet endrer seg altså først når serveren har startet det nye imaget. Venter du på en migrasjon, sjekk databasen, ikke workflowen. Migratoren kan melde suksess uten å ha kjørt noe, når ingen migrasjon mangler. Sjekk mot databasen, ikke mot loggen.

Rekkefølgen i entrypointet gjør skjemaendringer trygge: migrasjonen er ferdig før ny kode svarer på en eneste forespørsel. Et skript som må kjøre *etter* en migrasjon, for eksempel en backfill som skriver en ny enum-verdi, kan derfor ikke kjøres før den nye containeren faktisk har startet.

## Ting å ikke gjøre

- **Ikke lag taggen manuelt** med `git tag`. Skriptet finnes fordi sjekkene (i synk med origin, rent tre, riktig nummer for dagen) er lette å glemme, og en feil tag bygger et prod-image.
- **Ikke gjenbruk eller flytt en tag.** En release-tag er en fast markør, og imaget har samme navn. Trenger du å fikse noe, lag en ny tag.
- **Ikke gjenopprett en `dev`-branch.** Den ble fjernet med vilje: dobbel CI-venting (~20 min i stedet for ~10) og en merge-strategi nye utviklere måtte lære. Kommer det en «vi burde ha en staging-branch»-diskusjon, er det en egen avgjørelse.

## Rulle tilbake

Ingen revert-commit trengs. Hver release har sin egen Docker-tag, så serveren kan kjøre et tidligere image.

```bash
git tag --list '*.release-*' --sort=-creatordate | head -5
```

Finn taggen som var grønn, og start `ghcr.io/<eier>/leonardo-hovedside:<tag>` på serveren. Er problemet i koden, fiks det på `main` som vanlig via PR og slipp en ny release oppå.

### Bygge en gammel release på nytt

`deploy.yml` har `workflow_dispatch`, og bygget følger ref-en du oppgir:

```bash
gh workflow run deploy.yml --ref <forrige-grønne-tag>
```

Det bygger den gamle commiten på nytt og gjør `latest` til den koden. Bygget tar vanligvis under et minutt, siden lagene allerede ligger i cache.

To ting å vite:

- **`latest` peker nå på den gamle releasen.** Neste `cut-release` overskriver det, men starter noen «latest» i mellomtiden, får de den gamle koden.
- **Migrasjoner rulles ikke tilbake.** Basen blir stående på den nye releasens skjema mens koden er den gamle. Endringer som bare legger til (nye indekser, nye kolonner som kan være tomme) er trygge. En migrasjon som fjerner eller endrer noe den gamle koden leser, er det ikke. Da må du fikse framover, ikke tilbake.

## Hvis noe skurrer

- **Taggen ble pushet, men ingen bygg startet.** Sjekk at taggen matcher mønsteret i [deploy.yml](.github/workflows/deploy.yml) (`[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9].release-*`). En tag som `v1.2.3` starter ingenting.
- **Release-noten mangler.** `release_notes`-jobben krever at taggen finnes på remote (`--verify-tag`). Se jobbloggen i kjøringen.
- **Docker-imaget mangler release-taggen.** Sjekk `tags`-feltet i `docker/metadata-action`-steget i `deploy.yml`. Linja `type=ref,event=tag` er det som gir imaget release-taggen.
