# 0050. Eksterne apper promoterer egne opplastinger, og nøkkelen må stå sist i ruten

Status: godtatt

En app med egen database (eksempelet i koden er kontres, som er TIHLDE-spesifikt) lagrer asset-URL-er som verken `promoteAssetUrls` eller referansesjekken i oppryddingen kan se. Uten et eget endepunkt ville bildet blitt slettet to dager etter opplasting. `POST /api/assets/promote/:key` lar *bare den som lastet opp* promotere. Det er alt en ekstern klient trenger, og det hindrer at noen låser fast andres staged-filer. Er filen allerede `ready`, er det ikke en feil, men et vanlig nytt forsøk.

Routing-felle i Hono: nøkkelen er en sti (`uploads/2026/08/uuid_navn.webp`), så `:key{.+}` må være siste segment. `:key{.+}/promote` matcher aldri, fordi parameteren sluker suffikset og routeren ikke prøver på nytt. `GET /metadata/:key` er løst på samme måte.

Kode: `apps/api/src/routes/asset/promote.ts` (`promoteRoute`)
