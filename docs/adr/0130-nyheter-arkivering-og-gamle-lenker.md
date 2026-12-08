# 0130. Arkiverte nyheter er usynlige for publikum, og gamle lenker med tall-id gir 404

Status: godtatt

Arkivering er et tidspunkt (`archivedAt`), ikke et felt klienten setter: `archived` sier hvilken vei, utelatt lar tilstanden stå, og å arkivere noe som allerede er arkivert beholder originaldatoen. For alle uten nyhetstilgangene (samme sett som åpner nyhetsdelen av admin-panelet) er en arkivert artikkel borte: 404, også for reaksjoner. Lista ekskluderer arkiverte som standard fordi den er offentlig.

Det gamle systemet nummererte artikler, API-et bruker UUID, og migreringen beholdt ingen kobling. Gamle `/nyheter/302`-lenker ga Postgres-feilen `22P02` og dermed 500 (rundt 46 ganger på tre dager). Den offentlige detaljruten parser id-en selv og svarer 404, fordi 400 ville fått nettsidens feilgrense til å behandle en død lenke som en bug. På skriveruter kjøres `validator("param")` før `requireAccess`, fordi eierskapssjekken slår opp raden på id-en.

Kode: `apps/api/src/routes/news/get.ts`, `update.ts`, `delete.ts`, `list.ts`, `schema.ts` (newsIdParamSchema, newsListFilterSchema), `apps/api/src/routes/news/reactions/create.ts`, `apps/api/src/lib/news/middleware.ts` (NEWS_ARCHIVE_PERMISSIONS, canSeeArchivedNews)
