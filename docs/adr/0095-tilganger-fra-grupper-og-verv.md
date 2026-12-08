# 0095. Tilganger kommer fra roller, direkte tildelinger, verv og gruppemedlemskap, og leses live

Status: godtatt

En bruker kan ha en tillatelse fra åtte kilder: roller, direkte tildeling, verv (gruppe- eller globalt scope, pluss egne globale), medlemskap og lederskap i en gruppe (begge med gruppescope og globalt). Alt leses live fra medlemskapet når tilgangen sjekkes, så en tilgang kan ikke overleve jobben: gå ut av gruppa eller gå av som leder, og den er borte ved neste sjekk. Det er ingenting å synke.

## Tilganger på grupperaden

Før ble rollene `admin`, `hs` og `idkom` tildelt automatisk via `group.roleId`. Det gjorde det samme, men usynlig: at «alle i gruppen er administratorer» kunne bare leses og redigeres i databasen. Nå ligger det på grupperaden:

- `memberPermissions` (scopet til gruppa) og `memberGlobalPermissions` (hele organisasjonen) gjelder alle medlemmer.
- `leaderPermissions` og `leaderGlobalPermissions` gjelder lederen, og leses fra hvem som er leder akkurat nå. De trenger derfor ingen synk når lederen byttes.
- To lister i stedet for én avkrysning, så det er synlig hvilken av dem som ble gitt. Admin-UI-et kan både vise og redigere kolonnene.
- En hardkodet grunnpakke for ledere ble migrert inn i hver gruppe og fjernet, så det admin-UI-et viser er hele sannheten. Nye grupper får `DEFAULT_LEADER_PERMISSIONS` (arrangementsrettigheter), ellers kan lederen ikke lage arrangementer før noen huker dem av.
- Lederens tittel (`group.leaderTitle`) følger med tilgangene, så en gruppe som kaller lederen «President» slipper et ekstra verv.

De gruppevise listene lagrer bare tillatelsesnavnet; `@group:<slug>` legges på når listen leses. Hvis listen lagret ferdig scope, ville et nytt gruppenavn blitt kaskadert gjennom fremmednøklene, men ikke inn i tekst i en `text[]`, og alle tildelingene ville stille sluttet å virke.

Tilgangslister som leses ut, filtreres mot registeret (`knownPermissions`). Utdaterte strenger fra den gamle `hs`-rollen gir ingenting, men ville ellers fått neste lagring avvist som «Unknown permission» og gjort gruppa uredigerbar. Skrivingen avviser fortsatt ukjente verdier. Du kan bare gi tilganger du selv har, og bare med samme scope (se [ADR-0105](0105-eskaleringsvakt-for-tilganger.md)).

## RBAC-roller

Bare tre RBAC-roller er igjen, og ingen av dem styres fra UI-et: `root` (nødinngang), `member` (gulvet for aktive studenter, synket av Feide) og `alumni` (bare lesetilgang). Direkte tildelinger i `rbac_user_permission` har `scope` som en del av primærnøkkelen, og `"*"` betyr global.

Kode: `packages/auth/src/rbac/permissions/checker.ts` (permissionRows, getUserPermissions), `packages/db/src/schema/org.ts` (`group.memberPermissions`, `leaderPermissions`, `memberGlobalPermissions`, `leaderGlobalPermissions`, `leaderTitle`), `packages/db/src/schema/rbac.ts` (`userPermission`), `apps/api/src/db/seed/rbac.ts`, `apps/api/src/routes/groups/positions/member-permissions.ts`, `apps/api/src/routes/groups/positions/leader-permissions.ts`, `apps/api/src/lib/group/positions.ts` (knownPermissions), `apps/api/src/lib/group/index.ts` (DEFAULT_LEADER_PERMISSIONS, addUserToGroup, removeUserFromGroup)

## Konsekvenser

- Alle kildene hentes i én `UNION ALL`. Det var fire rundturer, og `get-session` kostet sju spørringer. Scope-literalen må castes til `text`, ellers nekter Postgres spørringen inne i en UNION.
- Leder er også medlem, så lederens tillatelser kommer i tillegg til medlemmenes.
- En arkivert gruppe gir ingenting, men radene står, så gjenoppretting gir tilgangene tilbake.
- Kommentarene i `members/add.ts` og `members/remove.ts` om at hjelperen «auto-tildeler RBAC-rollen (group.roleId)» er utdatert. Det er ingen rollesjonglering lenger.
