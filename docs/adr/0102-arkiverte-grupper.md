# 0102. En arkivert gruppe er tømt og låst, og bare `groups:manage` kan hente den tilbake

Status: godtatt

Arkivering tar ut alle medlemmene, lederen også, på samme vei som når de fjernes én og én: historikkraden skrives og vervene tas tilbake. Botsjefen (`finesAdminId`) nulles, ellers ville vedkommende styrt bøtene i en gjenopprettet gruppe de ikke er med i. Bøtene slettes, fordi hvem som fikk bot for hva ikke er historikk noen skal lese senere. Siden ingen leder er igjen, krever gjenoppretting `groups:manage`.

Alle skriveruter under `/groups/:slug/*` stoppes av én middleware (`blockWritesWhenArchived`) i stedet for en sjekk i hver handler, så nye ruter dekkes automatisk. Unntakene er de to veiene ut: `unarchive` og `DELETE /:slug`. Join-forespørsler som ble sendt før arkivering, kan ikke godkjennes etterpå.

Hovedstyret kan ikke arkiveres (en arkivert gruppe gir ingen tilganger), og heller ikke grupper Feide holder ved like.

Kode: `apps/api/src/routes/groups/index.ts` (blockWritesWhenArchived), `apps/api/src/routes/groups/archive.ts` (unarchiveAccess), `apps/api/src/lib/group/index.ts` (isArchivableGroup, acceptsJoinRequests), `apps/api/src/routes/groups/members/join-requests.ts`

## Konsekvenser

Middlewaren finner `:slug` ut fra `routePath`. En ny rute med en annen parameterstruktur under `/groups` må sjekkes mot den.
