# 0112. Bøter styres av medlemskap, ikke av tilgangssystemet

Status: godtatt

Bøter er en del av det å være i en gruppe, så det finnes ingen `fines:view` eller `fines:manage`. Reglene:

- **Gi bot:** ethvert medlem, botsjefen (selv om medlemskapet er utløpt) og `root`. Mottakeren må også være medlem, ellers kunne en gruppe bøtelegge hvem som helst på nettsiden. Tilgangen sjekkes før body valideres, så en utenforstående ikke lærer om en bruker finnes eller er medlem. `groupSlug` i body må være lik den i URL-en.
- **Lese:** medlemmer, botsjef, `root`. Den som har gått ut får se bøtene de selv er part i (gitt eller fått), men ikke hele lista. Den som aldri har vært medlem får 403.
- **Avgjøre (godkjenne, betalt, avvise, slette):** bare botsjef og gruppeleder, også i batch.
- **Rette selve boten (grunn, paragraf, antall):** bare botsjef. Verken giver eller mottaker kan skrive den om.
- **Forsvar:** bare mottakeren, og bare så lenge de er medlem.

I studie- og kullgrupper er medlemskap nødvendig, men ikke nok: medlemslista inneholder alle alumni, så Feide må fortsatt melde personen som aktiv student (`isFinesEligibleMember`). Botsjefen er unntatt. Serveren svarer på «kan denne brukeren bruke bøter her» (`viewerCanUseFines`) i stedet for å la frontend kopiere regelen.

Er botsystemet slått av, skjules alle bøter (`requireFinesGroup`). Lovverket bruker bevisst ikke den sjekken, fordi gruppa må kunne skrive paragrafene før systemet slås på. En bot kan bare vise til en paragraf i sin egen gruppes lovverk.

Kode: `apps/api/src/routes/groups/fines/permissions.ts` (isFinesEligibleMember, requireFinesGroup, canViewFines, wasEverGroupMember, canUpdateFines), `create.ts`, `update.ts`, `list.ts`, `get.ts`, `batch.ts`, `apps/api/src/routes/groups/laws/permissions.ts` (canManageLaws), `apps/api/src/routes/groups/get.ts`, `apps/api/src/routes/groups/schema.ts` (groupDetailSchema)

TIHLDE-spesifikt: vurder å fjerne.
