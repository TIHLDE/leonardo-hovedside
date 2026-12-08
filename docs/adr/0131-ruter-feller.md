# 0131. Felles feller i rutene: rekkefølge, validering før eierskap, query-booleans og sortering

Status: godtatt

- **Bokstavelige ruter før `/:param`.** Hono kjører alle matchende handlere i registreringsrekkefølge, så `/fines/statistics`, `/fines/users`, `/fines/batch`, `/submissions/download`, `/submissions/me`, `/applications/mine`, `/applications/options`, `/notification/device`, `/gallery/:slug/pictures`, `/members/history` og `/user/search` må registreres før ruta med parameter. Ellers blir ordet lest som id (for eksempel svarer `DELETE /notification/device` «notification not found»). `getUserRoute` (`/:id`) står sist.
- **`validator("param")` før `requireAccess`.** Eierskapssjekken slår opp raden på id-en, så en ugyldig UUID ville nådd databasen og gitt 500.
- **Booleans i query.** Bruk `z.stringbool()`, ikke `z.coerce.boolean()`, som leser `"false"` som `true`.
- **Total sortering.** Uten `orderBy` returnerer Postgres rader i vilkårlig rekkefølge: skjemaer hoppet i lista ved redigering, og paginering i botlista hoppet over og gjentok rader. Legg alltid til en tie-breaker (navn eller id).

Kode: `apps/api/src/routes/groups/fines/index.ts`, `apps/api/src/routes/form/index.ts`, `apps/api/src/routes/application/index.ts`, `apps/api/src/routes/notification/index.ts`, `apps/api/src/routes/gallery/index.ts`, `apps/api/src/routes/groups/members/index.ts`, `apps/api/src/routes/user/index.ts`, `apps/api/src/routes/news/update.ts`, `apps/api/src/routes/feedback/update.ts`, `apps/api/src/routes/job/schema.ts`, `apps/api/src/routes/notification/schema.ts`, `apps/api/src/routes/groups/form/list.ts`, `apps/api/src/routes/groups/fines/users.ts`
