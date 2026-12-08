# 0136. Serveren håndhever når påmeldingen åpner, og køen sorteres etter databasens klokke

Status: godtatt

Før var det bare knappen i frontend som stoppet påmelding før åpning. Da immatrikuleringsballet åpnet (21.08.2026), var ni medlemmer påmeldt før åpningssekundet, den tidligste 16 sekunder før. Køen sorteres etter `createdAt`, så den eneste måten å holde køen ærlig på er at serveren avviser de som kommer for tidlig (409).

`createdAt` settes med ``sql`now()` ``, ikke med en JS-`Date`. Det er samme klokke som standardverdien i kolonnen. To forskjellige tidskilder ville gitt nye påmeldinger feil plass i køen.

Primærnøkkelen er (bruker, arrangement). En ny påmelding etter en kansellert gjenbruker derfor samme rad og nullstiller alt fra forrige gang (plass på ventelista og oppmøte). En kansellert rad sperrer ikke ny påmelding. Varselet sier jo «Du kan melde deg på på nytt».

Svaret er fortsatt `pending`. Påmeldingen legges i køen med en gang, så klienten får den avgjorte statusen allerede første gang den spør.

Kode: `apps/api/src/routes/event/registration/create.ts`, `apps/api/src/lib/event/resolve-queue.ts`
