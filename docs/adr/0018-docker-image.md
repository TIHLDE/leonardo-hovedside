# 0018. Produksjons-imaget beholder byggestiene

Status: godtatt

Imaget bygges med `turbo prune @leonardo/api --docker` og `bun build`. Bundelen må ligge på samme sti som under bygget (`apps/api/dist`): `bun build` inliner JavaScript, men sharp krever sin native plattformpakke ved kjøring, og den letes opp fra bundelens mappe og oppover. Kopiert til `/usr/src/app/dist` fant den bare rot-`node_modules`, og API-et gikk ned 14. august 2026. Begge `node_modules` (rot og `apps/api`) må med, fordi API-ets avhengigheter er symlenker inn i `.bun`-lageret i rota.

## Feller

- `packages/db/drizzle` kopieres til `./drizzle` i arbeidsmappa, fordi `migrate.js` leter relativt til cwd.
- `APP_VERSION` og `GIT_SHA` er `ARG` helt til slutt, så en ny release gjenbruker alle lag over. Standard er `unknown`, så et lokalt bygg ikke later som det har en versjon.

Kode: `infra/docker/Dockerfile`
