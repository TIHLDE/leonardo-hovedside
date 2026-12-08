# 0116. Tilgang til skjemasvar følger gruppa som eier skjemaet

Status: godtatt

Et skjema eies av gruppa for et gruppeskjema og av arrangørgruppa for et arrangementsskjema. En tilgang scopet til den gruppa (det «Spørreskjema» på medlemstilganger eller et verv gir) holder for å lese, eksportere, redigere og slette svar. Ellers kunne gruppa laget et skjema den aldri fikk lese svarene på. Gruppelederen slipper alltid inn. Et skjema uten eier (frittstående eller mal) er bare globalt.

Arrangementsskjemaer følger i tillegg arrangementet: den som arrangerer eier svarene. Å opprette skjemaet krever `events:update`/`events:manage`, mens å lese svar krevde `forms:*`, og gruppenes medlemstilganger har bare de første. Komiteen kunne altså lage evalueringen uten å se svarene.

Den som forvalter skjemaene i gruppa ser også skjemaer som ennå ikke har åpnet eller har stengt. Egne svar hentes fra en egen rute (`/submissions/me`), ikke som filter på `/submissions`, fordi den lista krever forvaltningstilgang.

Kode: `apps/api/src/lib/form/service.ts` (canManageForm, formOwner), `apps/api/src/routes/groups/form/create.ts`, `apps/api/src/routes/groups/form/list.ts`, `apps/api/src/routes/form/submission/delete.ts`, `mine.ts`
