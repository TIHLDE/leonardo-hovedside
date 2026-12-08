# Oppfølging etter gjennomgangen av kommentarer

Funn fra arbeidet med å flytte kommentarer til [ADR-ene](adr/README.md). Hvert punkt er én ting å gjøre eller avklare.

## Før lansering

- `.github/workflows/deploy.yml` bygger og pusher Docker-imaget til GHCR, men ingenting deployer det ennå. Leonardo må sette opp sin egen server ([ADR-0020](adr/0020-release-med-tag.md)).
- `packages/ui/src/components/complex/markdown/internal/speller.ts`: `DEFAULT_DICTIONARY_URL` (`/dictionaries/nb`) fylles ikke av noe i repoet. `apps/web` må kopiere ordboka inn selv ([ADR-0016](adr/0016-norsk-stavekontroll.md)).
- `apps/web`: `/oauth/consent` finnes ikke ennå, og `/login` fører ikke en OAuth-klient videre etter innlogging. Det trengs først når en ekstern app skal logge inn med Leonardo ([ADR-0057](adr/0057-cors-og-auth-urler.md)).
- Feide må være satt opp med `FEIDE_CLIENT_ID` og `FEIDE_CLIENT_SECRET` i prod, og callback-URL-en i Feide-kundeportalen må peke til API-et (`/api/auth/callback/feide`). Innloggingen er bare testet mot et mock-API.
- `apps/web`: partnerlogoene i footeren lenker ingen steder, fordi Figma ikke har adresser.
- `apps/api/src/db/seed/org.ts` (`backfillGroupData`): styret og Webba får den nye tilgangen `overheard` bare hvis gruppen ikke har tilganger fra før. I en database der de alt har tilganger, må `overheard` legges til for hånd.
- `apps/api/src/routes/overheard/submit.ts`: mangler `x-forwarded-for`, deler alle innsendere samme grense på fem i timen. Sjekk at proxyen setter headeren i prod.
- `/om-leonardo/styret`: styremedlemmene må settes inn i vervene via API-et (`POST /api/groups/styret/positions/:positionId/holders`). Uten det står alle verv som «Ledig» ([ADR-0167](adr/0167-styret-offentlig-vervliste.md)).
- `/si-fra` og `/for-bedrifter` sender e-post. Sjekk at e-post virker i prod, og at `WHISTLEBLOWING_EMAIL` og `COMPANY_CONTACT_EMAIL` peker til riktige adresser ([ADR-0168](adr/0168-si-fra-sendes-pa-epost.md)).
- `/thesign`: utgavene fra den gamle siden (2023–2026) må lastes opp på nytt via `POST /api/toddel` ([ADR-0166](adr/0166-thesign-bruker-toddel.md)).
- `apps/web/src/routes/nyheter/index.tsx`: Figma har et toppbilde («(BILDE)») over «NYHETER». Det er utelatt til Leonardo sender et bilde.
- `apps/web/src/components/events/page-banner.tsx`: Figma har «(BILDE)» i toppfeltet på arrangementssiden. Leonardo må sende et bilde.
- `/arrangementsregler` er skrevet ut fra prikkreglene i API-et. Styret må godkjenne teksten, og reglene i koden må endres hvis Leonardo vil ha andre ([ADR-0170](adr/0170-pamelding-pa-nettsiden.md)).
- Vipps-betaling er bare testet mot et mock-API. Test et betalt arrangement i Vipps sitt testmiljø før det brukes.
- `apps/web`: nettsiden trenger en server (Nitro eller tilsvarende) og en Docker-jobb før den kan deployes.
- `apps/api/src/db/seed/org.ts`: grupper, verv og adresser er Leonardos (fra industrielldesign.no). Institutt (IPD) og studieprogram (MTDESIG) er også Leonardos ([ADR-0161](adr/0161-studieprogrammer-i-en-liste.md)). Sjekk med styret at tilgangene per verv stemmer ([ADR-0042](adr/0042-hs-tilganger-ved-subtraksjon.md)).
- `apps/api/src/lib/asset/index.ts`: `MAX_FILE_SIZE` (50 MB) er valgt ut fra store PDF-er. Vurder ut fra hva Leonardo laster opp, og hold nginx i takt ([ADR-0051](adr/0051-filstorrelse-og-nginx.md)).
- `apps/api/src/lib/event/strikes.ts` og `no-show.ts`: frysperioder, ventetider og antall prikker må bekreftes av styret ([ADR-0146](adr/0146-prikkenes-levetid-og-no-show.md)).
- `packages/db/src/schema/event.ts`: `priority_pool_group` er et arkiv over gamle pooler. En ny Leonardo-database har ingen rader å bevare, så tabellen kan fjernes ([ADR-0142](adr/0142-prioriteringspooler.md)).

## Etter sikkerhetsgjennomgangen

- `EMAIL_API_KEY` har ikke lenger en standardverdi. E-post-API-et er av til nøkkelen er satt i prod.
- `TRUSTED_PROXY_COUNT` må stemme med antall proxyer foran API-et i prod. Ellers treffer grensene for innsending feil adresse.
- Better Auth sin `advanced.ipAddress` og `trustedProxies` er ikke satt. Sett dem når proxyen i prod er kjent.
- Utestengte brukere kan beholde en åpen økt til `cookieCache` går ut. Vurder kortere levetid eller å tømme øktene ved utestengning.
- `encryptOAuthTokens` er av i Better Auth. Skru det på sammen med en plan for tokenene som alt er lagret.
- PDF-er vises fortsatt rett i nettleseren, fordi thesign leses der. Vurder å servere dem fra et eget domene.
- Arrangører kan melde på hvilket som helst medlem og se allergier. Bekreft med styret at det er meningen.
- Vipps-webhooken har ingen grense for hvor gamle meldinger som godtas. Lav risiko, men verdt å se på.
- GitHub: tag-regler for `*.release-*`, standard `GITHUB_TOKEN` til bare lesing, og at Actions ikke kan godkjenne PR-er. Det er innstillinger i repoet, ikke kode.
- `bun audit` viser fortsatt sårbarheter i verktøy som bare brukes i utvikling (e-postforhåndsvisning, shadcn og lignende). Oppdater når pakkene får rettelser.

## Mulige feil funnet i gjennomgangen

- `apps/api/src/db/seed/org.ts` (`backfillGroupData`): kommentaren sier at en liste som er tømt med vilje, får være i fred, men koden fyller den igjen ved neste oppstart. Bestem hva som er riktig ([ADR-0041](adr/0041-seed-backfill-hver-oppstart.md)).
- `apps/api/src/lib/event/payment.ts` og `apps/api/src/routes/event/update.ts`: `createPaymentObligations` legger timere i køen _inne i_ transaksjonen, mens kapasitetsøkningen kaller `promoteFromWaitlist` _utenfor_. Velg én regel og skriv den i én ADR ([ADR-0149](adr/0149-flere-betalingsrader-per-medlem.md), [ADR-0141](adr/0141-ledig-plass-gar-til-ventelista.md)).
- `packages/ui/src/components/complex/markdown/internal/remark-spacer-paragraph.ts` (`isSpacer`): sjekker bare at `hProperties` finnes, ikke at `data-spacer`-nøkkelen er satt.
- `packages/db/src/schema/asset.ts`: en tredje verdi i `assetVisibility` ble valgt bort på grunn av DROP TABLE-er i Drizzle-snapshotet. Etter re-baselinen kan grunnen være borte ([ADR-0047](adr/0047-asset-synlighet.md)).
- `packages/ui/src/components/complex/pdf-placement/`: komponenten ble laget for kontrakt-PDF-er og har ingen brukere etter at kontraktmodulen ble fjernet. Vurder å slette den.

## Bør bli test

- `apps/api/src/routes/user/index.ts`, `groups/fines/index.ts`, `form/index.ts`, `application/index.ts`, `notification/index.ts`, `gallery/index.ts`, `groups/members/index.ts`: test at `GET /user/search`, `GET /fines/statistics`, `PATCH /fines/batch`, `GET /submissions/me`, `GET /applications/options`, `DELETE /notification/device` og `GET /members/history` treffer riktig handler og ikke `/:id`.
- `apps/api/src/routes/event/index.ts`: test at `/strikes`, `/my-registrations`, `/my-upcoming-registrations`, `/calendar/...` og `/favorite` gir sin egen handler og ikke en 404 fra et oppslag på arrangementet.
- `apps/api/src/middleware/pagination.ts` (`getNextPage`): siste side gir `nextPage: null` (sjekk `pagination.test.ts`).
- `packages/auth/src/rbac/permissions/checker.ts` (`getUserPermissions`): en ikke-gruppeskopbar tillatelse holdt `@group:x` (f.eks. `news:update`) skal ikke komme ut, og en ressurs-scopet tildeling skal ikke slippe gjennom `anyGroupScope`.
- `packages/auth/src/rbac/permissions/checker.ts` (`permissionRows`): en arkivert gruppe gir ingen tillatelser fra medlemskap, lederskap eller verv.
- `packages/auth/src/rbac/roles/hierarchy.ts`: en bruker med `root` via verv (ingen rolle) får posisjon over toppen og kan tildele roller.
- `packages/auth/src/index.ts` (`hooks.before`): `username` i body ignoreres for studentadresse på `/sign-up/email`, og svaret avslører ikke `approvalStatus`.
- `packages/auth/src/index.ts` (`databaseHooks.account.create`): ubekreftet passord slettes faktisk ved Feide-kobling (sjekk om `unproven-credentials.test.ts` dekker rekkefølgen).
- `packages/auth/src/feide.ts` (`inRegistrationWindow`): grensene 31. juli 22:30 UTC (= 1. august Oslo) og 15./16. februar.
- `packages/auth/src/feide.ts` (`campusOfCourseCode`): `TDT4127`, `EXPH0600`, `PROG1001` og `HMS0002` gir null.
- `packages/auth/src/feide.ts` (`resolveCampus`): uten `membership.active` på emner stemmer alle emner, og uavgjort gir null.
- `apps/api/src/routes/user/delete.ts`: sletting av en bruker som er botsjef lykkes og feiler ikke på fremmednøkkel (sjekk `user-delete.test.ts`).
- `apps/api/src/lib/auth-cookies.ts`: `__Secure-`-navn får `Secure` i slette-headeren.
- `apps/api/src/lib/ctx.ts`: `createAppContext` setter aldri `DANGEROUSLY_SET_INSECURE_HASHING_ALGORITHM: true`.
- `packages/db/src/index.ts` (`buildOptions`, `createDb`): `lock_timeout`, `statement_timeout` og `idle_in_transaction_session_timeout` settes, `max` er 25, og `DISABLED_TIMEOUTS` gir 0.
- `packages/db/src/index.ts` (`watchSaturation`): med falske timere, ingen varsel under 10 s, varsel etter, og «recovered» bare etter et varsel.
- `packages/db/src/schema/notification.ts`: `notification_user_id_created_at_idx` er `DESC NULLS FIRST` (les `pg_indexes` i PGlite), eller `EXPLAIN` bruker indeksen uten sortering.
- `packages/db/src/schema/*` (`pgTableCreator`): feiler hvis to tabeller har samme korte navn eller samme typenavn.
- `packages/db/src/relations.ts` (`user.settings`): en bruker uten innstillingsrad leses ikke som godkjent i `get-session` (sjekk om `user-approval.test.ts` dekker det).
- `apps/api/package.json` (`--external sharp`): røyktest som bygger, laster `dist` og sjekker at `optimizeImage` ikke gir `null`.
- `infra/docker/Dockerfile`: CI bygger imaget, men starter det ikke. En røyktest som starter containeren og kaller `GET /api/version` ville fanget sharp-feilen fra 14. august 2026.
- `apps/api/src/lib/asset/index.ts` (`deleteAsset`): alle `derivatives/w*/…`-objekter slettes.
- `apps/api/src/routes/asset/download.ts`: `?w=` utenfor tillatt-listen avvises eller ignoreres, og private svar har `Cache-Control: private` (sjekk `member-readable.test.ts`).
- `apps/api/src/routes/asset/promote.ts`: bare den som lastet opp kan promotere, og nøkler med `/` matcher.
- Rutene som lagrer opplastinger (se [ADR-0045](adr/0045-opplastinger-staging-og-opprydding.md)): assetet er krevd og ikke lenger i staging etter lagring.
- `packages/core/src/env.ts` (`parseEnv`): `BETTER_AUTH_SECRET`-aliaset, `MAIL_FROM` med visningsnavn i `MAIL_ALLOWED_FROM_LIST`, og at `WEBSITE_URL` ikke blir localhost i produksjon.
- `packages/core/src/http.ts` (`requestUrlOf`): query-streng, `user:pass@` og `data:`-innhold havner ikke i feilmeldingen ved timeout.
- `packages/core/src/services/storage/s3.ts`: `throwOnRequestTimeout` er satt.
- `packages/core/src/services/cache/redis.ts` (`INCREMENT_SCRIPT`): en JSON-verdi under nøkkelen starter tellingen på nytt i stedet for å kaste (sjekk `secondary-storage.test.ts`).
- `apps/api/src/lib/logger.ts` (`serializeError`): `[err].map(serializeError)` gir cause-kjeden, og `detail` logges aldri (sjekk `error-serializer.test.ts`).
- `packages/core/src/services/queue/in-memory.ts`: forsinkede jobber kjøres ikke i inline-modus.
- `apps/api/src/lib/user/study.ts` og `apps/api/src/routes/user/list.ts`: `deriveStudyFromGroups` og SQL-en med `DISTINCT ON` velger samme studie (bytte fra bachelor til master, `fondsforvalter` med type STUDY, ukjent år, Feide inaktiv).
- `apps/api/src/lib/form/service.ts`: tabelltest av `resolveScheduledOpenState` (alle tre reglene) og `findDestructiveFieldChanges` (fjernet spørsmål, fjernet alternativ, typebytte, manglende `options`, id fra et annet skjema).
- `apps/api/src/lib/form/service.ts` (`submissionSpotHolders`): evalueringssvar fra `attended` telles, og svar fra ventelista telles ikke.
- `apps/api/src/lib/form/evaluation.ts`: en evaluering eldre enn 30 dager blokkerer ikke, og `registered` uten `attended` teller ikke.
- `apps/api/src/lib/user/settings.ts`: `PATCH /user/me/settings` med bare `acceptsEventRules` virker for et medlem uten rad og setter ikke `allowsPhotosByDefault` til false; onboarding etter en plassholderrad lykkes; en delvis oppdatering uten `allergies` tømmer dem ikke.
- `apps/api/src/lib/user/settings.ts` (`normalizeCustomAllergies`): «Nøtter», «nøtter» og «nøtter » blir én.
- `apps/api/src/lib/group/index.ts`: ny leder setter forrige ned, men ikke i `interestgroup`; `isDerivedGroupType("STUDY")` er sann.
- `apps/api/src/lib/group/positions.ts` (`canManageLeaderPermissions`): gruppelederen får 403 på `PATCH` av egne ledertilganger.
- `apps/api/src/routes/groups/update.ts`: en leder som sender samme `type`, skriver ikke typen.
- `apps/api/src/routes/groups/index.ts` (`blockWritesWhenArchived`): alle skriveruter under `/groups/:slug` gir 409 på arkivert gruppe, unntatt `unarchive` og `DELETE`.
- `apps/api/src/routes/groups/fines/serialize.ts`: paragraf 3.10 vises som «3.10» både i lovverk og bot.
- `apps/api/src/routes/groups/fines/statistics.ts` og `users.ts`: ubetalt total er lik summen per medlem etter at et medlem er fjernet.
- `apps/api/src/routes/groups/fines/image.ts`: utenforstående får 404, ikke 403.
- `apps/api/src/routes/news/get.ts`: `/news/302` gir 404, ikke 500.
- `apps/api/src/routes/job/list.ts`: en annonse med frist i dag vises kl. 00:30 Oslo-tid, og `?expired=false` tolkes som false.
- `apps/api/src/routes/feedback/update.ts`: forfatteren får 403 på statusendring, og innholdet er låst etter en annens stemme.
- `apps/api/src/routes/application/create.ts`: et vedlegg lastet opp av en annen bruker avvises, og CC utenom adressen fra `financeEmailForGroup` avvises.
- `packages/email/src/date.ts`: et arrangement kl. 23:30 Oslo-tid dateres til riktig dag.
- `apps/api/src/lib/oslo-day.ts`: `startOfTodayInOslo` rett etter midnatt Oslo-tid, både sommer og vinter.
- `apps/api/src/routes/event/payment/webhook.ts`: en refundert betaling med `capturedAmount > 0` går ikke tilbake til `paid` når webhooken kommer på nytt; ukjent referanse gir 2xx; `failed` fra en avbrutt referanse overskriver ikke raden med den nye checkouten.
- `apps/api/src/lib/event/payment.ts` (`handlePaymentExpiration`): en gammel timer står ned for en nyere rad med frist som ikke har gått ut, men ikke for en nyere `pending`-rad uten frist; kansellerer ikke når en annen rad er betalt; fristen forlenges bare én gang.
- `apps/api/src/lib/event/payment.ts` (`paymentDeadline`): fristen settes ikke senere enn start, men får ikke taket når arrangementet alt har startet.
- `apps/api/src/lib/event/payment.ts` (`promoteFromWaitlist`): to kall samtidig flytter opp nøyaktig én; ingen flyttes opp når `requiresSigningUp` er av.
- `apps/api/src/lib/event/resolve-registration.ts`: plassen etter et bytte går til den øverste prioriterte på ventelista, ikke den nyankomne; et medlem som får plass og byttes ut i samme runde ender på ventelista; to nyankomne i samme batch ordnes etter `createdAt`.
- `apps/api/src/lib/event/priority.ts` (`computeUserClassYear`, `computeClassStanding`, `findSupersededStudySlugs`): bachelor → master gir riktig klassetrinn; ferdig bachelor gir null; medlemmer uten program blir ikke alumni; én enkelt `false` gir ikke «avsluttet».
- `apps/api/src/lib/event/priority.ts` (`matchesPriorityRules`, `isUserPrioritized`): tre prikker treffer fortsatt poolen, men gir ikke prioritet; navngitte med prikker mister prioriteten, men byttes ikke ut med bekreftet plass.
- `apps/api/src/lib/event/strikes.ts` (`getStrikeActiveCutoff`): grensen over sommer- og vinterfrys, også over nyttår.
- `apps/api/src/lib/event/no-show.ts`: ingen prikker når ingen er sjekket inn, og ingen på betalte arrangementer selv om `canCauseStrikes` er satt.
- `apps/api/src/routes/event/registration/create.ts`: 409 før `registrationStart`; ny påmelding etter en kansellert gir `pending` og nullstiller `waitlistPosition` og oppmøte.
- `apps/api/src/routes/event/update.ts`: oppdatering uten `price` beholder prisen; uten `priorityUserIds` beholdes de navngitte; økt kapasitet flytter folk opp; en betalt rad med prikker ryddes ved lagring i stedet for å avvises.
- `apps/api/src/routes/event/payment/list.ts`: `events:manage` uten `events:payments:view` skal gi tilgang. Det dokumenterer at tilgangene må listes opp en for en.
- `apps/api/src/lib/event/ical.ts` (`foldLine`): linjebryting teller oktetter (æøå og emoji), og fortsettelseslinjer begynner med mellomrom.
- `apps/api/src/routes/event/allergy/list.ts`: to katalograder med samme navn og ulik slug telles som én.
- `packages/ui/src/lib/heic.ts`: `isHeicFile` kjenner igjen `.heic` med tom `type` og `application/octet-stream`.
- `packages/ui/src/lib/image-compression.ts`: GIF og ikke-bilder returneres urørt; feil i krymping gir originalen; resultatet er `instanceof File` med riktig filendelse.
- `packages/ui/src/components/complex/markdown/internal/speller.ts`: `isCompound` godtar «bedriftspresentasjon» og «fadderuke»; `shouldSkip` hopper over VERSALER, CamelCase og ord med tall.
- `packages/ui/src/components/ui/progress.tsx`: `progressAriaValueText` gir samme streng uavhengig av lokale.
- `packages/ui/src/components/ui/button.tsx`: `isLinkRender` (href/to), og at lenker ikke får `role="button"`.
- `packages/ui/src/components/ui/number-field.tsx`: «491,30» parses som 491,3 med norsk locale.
- `packages/ui/src/styles.css`: easing-tokenene finnes i bygget CSS selv uten brukere (sikrer `@theme static`).
- `scripts/release-notes.ts` (`memberNotes`): «-» hoppes over, flerlinjede punkter slås sammen, HTML-kommentarer fjernes.
- `scripts/cut-release.ts`: neste nummer for dagen og forrige tag (trekk ut som rene funksjoner først).

## Bør få bedre navn

- `packages/auth/src/feide.ts`: `syncFeideHook` → `syncFeideAfterSignInCallback`, `queueForApprovalIfUnresolved` → `queueForApprovalWhenFeideLeftNoBaselineRole`, `keepExistingMemberships` → `keepProgrammesConfirmedInTrondheim`, `confirmCampus` → `recordCampusOnce`, `hasFinishedProgramme` → `isProvablyPastProgrammeLength`, `inRegistrationWindow` → `inSemesterRegistrationWindowOslo`.
- `packages/auth/src/feide.ts`: `revokedPasswords` / `noteRevokedPassword` → `pendingPasswordRevokedRedirects` / `rememberPasswordRevokedForRedirect`.
- `packages/auth/src/index.ts`: `trustedSignUpStore` → `trustedServerSignUpContext`, `OAUTH_CLIENT_REFERENCE` → `ORGANISATION_OAUTH_CLIENT_OWNER`, `secondaryStorageFrom` → `secondaryStorageWithBoundMethods`.
- `packages/auth/src/rbac/permissions/checker.ts:hasPermission` → `hasGlobalPermission`.
- `apps/api/src/lib/auth.ts`: `isMemberAudience` → `canSeeMemberOnlyContent`, `userFromClaims` → `userFromTokenClaimsWithoutDb`.
- `apps/api/src/middleware/auth.ts:assertApproved` → `rejectPendingApproval`.
- `apps/api/src/middleware/auth-or-api-key.ts`: del opp i `tryOAuthToken`, `tryApiKey` og `trySessionCookie`, så nummererte kommentarer blir unødvendige.
- `apps/api/src/middleware/pagination.ts:PagniationResponseSchema` → `PaginationResponseSchema` (skrivefeil).
- `apps/api/src/lib/asset/member-readable.ts`: `answers` → `memberReadableKeyCache`, `pointsAtKey` → `endsWithAssetUrl`.
- `apps/api/src/lib/storage/index.ts`: `getObject` / `putObject` / `deleteObject` → `getDerivedObject` / `putDerivedObject` / `deleteDerivedObject`; fjern aliasene `StorageService` og `StorageClient` og bruk `AssetStorageService`.
- `apps/api/src/lib/ctx.ts`: `AppContext.bucket` → `assetStorage`, `AppContext.emailDelivery` → `directEmailTransport`.
- `packages/db/src/index.ts`: `REQUEST_TIMEOUTS` → `HTTP_REQUEST_DB_TIMEOUTS`, `DISABLED_TIMEOUTS` → `LONG_RUNNING_DB_TIMEOUTS`, `POOL_MAX` → `API_POOL_MAX_CONNECTIONS`, `watchSaturation` → `warnWhenPoolSaturated`, `attachErrorHandler` → `logIdleClientErrors`.
- `apps/api/src/lib/asset/worker.ts:runAssetCleanup` → `deleteOrRescueExpiredStagedAssets`.
- `apps/api/src/lib/asset/references.ts`: `findAssetReferences` → `findAssetReferencesLoosely`, `collectReferencedAssetKeys` → `collectExactAssetReferences`.
- `apps/api/src/lib/asset/index.ts:MAX_FILE_SIZE` → `MAX_UPLOAD_BYTES`.
- `apps/api/src/lib/logger.ts:writeLog` → `writeLogWithoutThrowing`.
- `apps/api/src/lib/client-info.ts:socketAddress` → `peerAddressFromBunServer`.
- `apps/api/src/lib/cache.ts:getRedis` → `getStandaloneRedis`.
- `apps/api/src/lib/route.ts:route` → `createRouter`.
- `apps/api/src/migrate.ts:MIGRATIONS_FOLDER` → `IMAGE_MIGRATIONS_FOLDER`.
- `apps/api/src/db/seed/index.ts:runBackfills` → `runEveryBootBackfills`.
- `apps/api/src/test/config/integration/index.ts`: `snapshotMethods` / `restoreMethods` → `snapshotPatchedMethods` / `restorePatchedMethods`.
- `apps/api/src/test/config/integration/util/create-test-group.ts:createTestGroup`: lag unik slug (f.eks. `crypto.randomUUID()`), så testene slipper eksplisitte slugger.
- `seedBaselineRoles` finnes i tre testfiler: flytt til `apps/api/src/test/config/integration/util` som `createBaselineRoles`.
- `packages/db/src/schema/org.ts:groupType` → `legacyGroupTypeHints` (kolonnen bruker den ikke), eller gjør `group.type` til ekte enum.
- `packages/db/src/schema/org.ts:group.imageUrl` → `photoUrl` (bare TS-navnet), så forskjellen fra `logoUrl` blir tydelig.
- `packages/db/src/schema/api-key.ts`: `permissions` / `metadata` → `permissionsJson` / `metadataJson` (lagres som JSON-tekst).
- `apps/api/src/routes/groups/schema.ts:is_open_for_submissions` (lagret bryter) → `open_switch` eller `accepts_submissions_switch`; i `apps/api/src/routes/form/schema.ts` → `is_open_now`.
- `apps/api/src/lib/form/service.ts`: `submissionSpotHolders` → `usersWhoseAnswersCount`, `resolveScheduledOpenState` → `resolveOpenSwitchAndSchedule`.
- `apps/api/src/lib/group/index.ts:isGroupLeader` og `apps/api/src/lib/group/middleware.ts:isGroupLeader` har samme navn og ulik signatur: gi middleware-varianten navnet `isGroupLeaderOwnership`.
- `apps/api/src/lib/group/index.ts`: `allowsNonMemberLeader` → `allowsLeaderFromOutside`, `DEFAULT_LEADER_PERMISSIONS` → `NEW_GROUP_LEADER_PERMISSIONS`.
- `apps/api/src/lib/group/positions.ts:knownPermissions` → `dropUnknownPermissions`.
- `apps/api/src/routes/groups/fines/permissions.ts`: `isFinesEligibleMember` → `countsAsMemberForFines`, `requireFinesGroup` → `requireGroupWithFinesActivated`.
- `apps/api/src/lib/user/settings.ts:IMPLICIT_SETTINGS_DEFAULTS` → `PLACEHOLDER_SETTINGS_FOR_MISSING_ROW`.
- `apps/api/src/lib/user/study.ts:hasActiveStudyProgram` → `feideConfirmsEnrolment`.
- `apps/api/src/lib/notification/index.ts:toAbsoluteLink` og `apps/api/src/lib/notification/deferred.ts:toAbsoluteLink` → én delt `absoluteEmailLink`.
- `apps/api/src/routes/groups/archive.ts:unarchiveAccess` → `requireManageToUnarchive`.
- `apps/api/src/routes/application/create.ts:finalizeApplication` → `attachRenderAndNotify`.
- `apps/api/src/routes/feedback/update.ts:isModerating` → `changesModerationFields`.
- `apps/api/src/lib/event/payment.ts`: `DEFAULT_PAYMENT_GRACE_MINUTES` → `PAYMENT_GRACE_MINUTES`, `reconcileWithProvider` → `fetchProviderVerdict`, `handlePaymentExpiration` → `enforcePaymentDeadline`.
- `apps/api/src/lib/event/payment.ts:createPaymentObligation`: `graceMinutes` bør bli `waitlistPromotion: boolean` eller en type frist; dokumentasjonen omtaler fortsatt fristen som «the event's own grace period».
- `apps/api/src/lib/event/resolve-registration.ts:rightfulHeir` → `topOfWaitlist`.
- `apps/api/src/lib/event/priority.ts`: `findSwapTarget` → `findLatestUnprioritizedSpotHolder`, `matchesPriorityRules` → `isCoveredByPriorityRules`, `activeGroupsOnly` → `unarchivedGroupsOnly`.
- `apps/api/src/lib/event/payment-review.ts` og `no-show.ts`: `PAYMENT_REVIEW_LOOKBACK_DAYS` og `NO_SHOW_LOOKBACK_DAYS` kan bli én `ENDED_EVENT_LOOKBACK_DAYS`, siden de er like med vilje.
- `apps/api/src/lib/event/access.ts:DEFAULT_STATUSES` → `SPOT_HOLDING_STATUSES_FOR_COUNT` eller `ATTENDING_STATUSES`.
- `apps/api/src/routes/event/payment/create.ts:startedPayment` → `providerCheckout`.
- `apps/api/src/lib/jobs.ts:running` (i deadline-sweep) → `sweepInProgress`.
- `apps/api/src/lib/vipps.ts:pruneForeignWebhooks` → `pruneStaleWebhooksForOurUrl` (den sletter bare våre egne).
- `packages/ui/src/components/complex/markdown/internal/remark-raw-html.ts`: `SKJULT_INNHOLD` → `TAGS_WITH_HIDDEN_CONTENT`, `skjuler` → `insideHiddenTag`, `lukkes` → `isClosingTag`, `lagtInn` → `insertedCount`, `resten` → `nonImageNodes`.
- `packages/ui/src/components/complex/markdown/internal/remark-spacer-paragraph.ts`: `BLANK` → `INVISIBLE_ONLY`, `isSpacer` → `isSpacerParagraph`.
- `packages/ui/src/components/complex/markdown/internal/speller.ts:CUSTOM_WORDS` → `ASSOCIATION_WORDS`, og gjør lista til en prop eller konfig.
- `packages/ui/src/styles.css:--logo` → `--brand` (styrer `--primary`, `--ring` og sidebar, ikke bare logoen).

## Utdaterte eller feil kommentarer som ble fjernet

- `apps/api/src/lib/service/api-key.ts` og `apps/api/src/middleware/auth-or-api-key.ts`: sa feil prefiks, men prefikset er `leonardo_`.
- `apps/api/src/routes/user/register.ts` og `apps/api/src/routes/user/index.ts` (`requireLocalEmailVerified`): sa at registrering krever `@stud.ntnu.no`; det gjør den ikke lenger.
- `apps/api/src/lib/auth.ts` (`userFromClaims`): sa «add it to `jwt.definePayload`», men ingen slik konfigurasjon finnes i `createAuth`.
- `packages/auth/src/index.ts` (oauthProvider): nevnte «roles + groups embedded in JWT»; bare tillatelser legges i tokenet.
- `apps/api/src/lib/feedback/serialize.ts`: JSDoc-en sa at forfatteren alltid sendes med og at frontenden skjuler den; API-et skjuler forfatteren.
- `apps/api/src/routes/groups/positions/create.ts`: sa «a position has one holder»; et verv kan ha flere innehavere (se `positions/assign.ts`).
- `apps/api/src/routes/groups/members/add.ts`, `remove.ts` og JSDoc på `addUserToGroup`/`removeUserFromGroup`: nevnte auto-tildeling av RBAC-rolle (`group.roleId`), som ikke skjer lenger.
- `apps/api/src/lib/application/pdf/expense.tsx`: sa «Preformatted, e.g. "1 250 kr"», men `formatNok` gir alltid øre («1 250,00 kr»).
- `apps/api/src/test/config/integration/index.ts`: sa «truncate + re-seed»; det finnes ingen re-seed, databasen starter tom.
- `packages/ui/src/components/ui/motion.tsx`: sa at stagger er «capped at 8 children»; CSS-en stopper på 5 steg.
- `.github/workflows/deploy.yml`: viste til `scripts/cut-release.sh`; skriptet er `scripts/cut-release.ts`.
- `packages/ui/src/components/complex/markdown/directive.ts`: JSDoc-en for `defineDirective` sto over `emptyRegistry`.
- Flere kommentarer pekte på en frontend-mappe (`copy-dictionary.ts`, `HeroSectionBackground`) som ikke finnes i repoet.
