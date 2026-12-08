# 0167. Styresiden henter verv fra en egen offentlig rute

Status: godtatt

`/om-leonardo/styret` skal vise hvem som sitter i hvilket verv uten at man er logget inn, som på den gamle siden. Den vanlige vervlista (`GET /api/groups/:slug/positions`) krever innlogging og viser tilgangene til hvert verv. Den lot vi være.

I stedet finnes `GET /api/groups/:slug/positions/public`. Den gir bare vervets navn, beskrivelse og e-post, og navn og bilde på dem som har vervet. Bruker-ID og tilganger er utelatt. Private grupper svarer 403, som ellers.

Hvert verv har fått to nye felt:

- `contactEmail`: felles adresse for vervet, for eksempel `ilpresidente@`. Adressen følger vervet, ikke personen, så den kan stå i seeden.
- `sortOrder`: rekkefølgen i lista. Opprettelsestid kan ikke brukes, fordi flere verv som lages i samme transaksjon får samme tid.

Seeden setter e-post og rekkefølge på styrevervene der e-posten mangler.

Kode: `apps/api/src/routes/groups/positions/public-list.ts`, `apps/api/src/db/seed/org.ts`, `apps/web/src/routes/om-leonardo/styret.tsx`
