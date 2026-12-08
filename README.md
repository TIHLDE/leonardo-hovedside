# Leonardo

Nettsiden til Leonardo, linjeforeningen for industriell design ved NTNU.

Monorepo for API-et (`apps/api`) og nettsiden, som kommer i `apps/web`. API-et er bygget med Hono, Drizzle og PostgreSQL, med innlogging via Feide og e-post, påmelding til arrangementer og betaling med Vipps.

## Kom i gang

Krever Bun 1.4 eller nyere og Docker.

```bash
bun install
cp .env.example .env
bun dev
```

`bun dev` starter Postgres, Redis, e-postfanger og S3 i Docker, pusher databaseskjemaet og starter API-et.

## Kommandoer

| Kommando              | Hva den gjør                                 |
| --------------------- | -------------------------------------------- |
| `bun dev`             | Starter utviklingsmiljøet                    |
| `bun run build`       | Bygger alle pakker                           |
| `bun run typecheck`   | Typekontroll                                 |
| `bun run lint`        | Lint med oxlint                              |
| `bun run format`      | Sjekker formatering med oxfmt                |
| `bun run test`        | Kjører alle tester                           |
| `bun run db:generate` | Lager en ny migrering fra skjemaet           |
| `bun run db:check`    | Sjekker at migreringene stemmer med skjemaet |
| `bun run email`       | Forhåndsviser e-postmalene                   |

API-dokumentasjonen ligger på `/docs` når API-et kjører.

## Struktur

```
apps/api          Hono-API
packages/auth     Innlogging og tilgangsstyring
packages/core     Miljøvariabler, Redis og jobbkø
packages/db       Drizzle-skjema og migreringer
packages/email    E-postmaler
packages/sdk      Typet klient generert fra API-ets OpenAPI-spesifikasjon
packages/ui       Felles komponenter
infra/docker      Docker Compose og Dockerfile
```

## Bidra

Lag en branch fra `main` og åpne en pull request. CI må være grønn før noe merges.

Bygget på [Photon](https://github.com/TIHLDE/Photon), API-et til TIHLDE.
