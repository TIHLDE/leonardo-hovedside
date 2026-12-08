# 0135. Album har lesbare slugs med suffiks ved kollisjon, og bilder vises eldst først

Status: godtatt

Slug er den offentlige URL-nøkkelen. Norske bokstaver translittereres («Låvefest» blir «laavefest», ikke «l-vefest»), og titler som gjentas hvert år («Julebord») får et tallsuffiks i stedet for å feile. Oppslag godtar både slug og UUID, fordi eldre lenker og admin-verktøy bruker id. Bilder sorteres eldst først (med id som tie-breaker), så paginering legger til nederst og aldri stokker om det brukeren ser. Et album uten forside får første opplastede bilde.

Drizzle-felle: et korrelert `sql`-fragment i et select-felt rendres med ukvalifiserte kolonner og sammenligner stille feil kolonner, så bildetallet telles i en gruppert subquery. En LEFT JOIN gir et objekt med bare null-felt, ikke `null`, for album uten arrangement.

Kode: `apps/api/src/lib/gallery/index.ts` (slugifyTitle, generateUniqueAlbumSlug, findAlbumBySlugOrId), `apps/api/src/routes/gallery/list.ts`, `apps/api/src/routes/gallery/pictures/list.ts`, `apps/api/src/routes/gallery/pictures/create.ts`
