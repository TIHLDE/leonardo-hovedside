# 0175. Docker-imaget installerer pakker uten installasjonsskript

Status: godtatt

`bun install` i Dockerfile kjører med `--ignore-scripts`. Innebygd kode kommer bare fra ferdigbygde plattformpakker, som `@img/sharp-linux-x64` og `@msgpackr-extract/msgpackr-extract-linux-arm64`, aldri fra et skript som bygger eller sjekker noe under installasjonen.

Uten flagget kjørte Bun installasjonsskriptet til `msgpackr-extract` (via BullMQ). På Linux arm64 krasjer skriptet når det leter etter den ferdigbygde fila, prøver så å kompilere, og feiler fordi imaget ikke har Python. Bun sletter da pakken, men lar lenken til den stå. `bun build` følger lenken og stopper med «File not found». På x64 gikk skriptet gjennom, så feilen viste seg bare på Mac-er med Apple-brikke. Skriptene til `ssh2` og `cpu-features` feilet på begge plattformer av samme grunn, så ingen pakke mister noe på flagget.

`msgpackr` bruker den raske innebygde varianten når den lar seg laste, og faller ellers tilbake til ren JavaScript. Begge gir samme resultat.

## Konsekvenser

- En ny avhengighet som bare virker etter sitt eget installasjonsskript, virker ikke i imaget. Velg en pakke med ferdigbygde plattformpakker, eller bygg det som trengs i et eget steg i Dockerfile.
- CI bygger imaget på både x64 og arm64 (ADR 0021), så en slik avhengighet stopper PR-en.

Kode: `infra/docker/Dockerfile`, `.github/workflows/ci.yml` (job `docker-image`)
