# 0165. Overhørt: anonym innsending, og styret godkjenner før noe vises

Status: godtatt

Hvem som helst kan sende inn et sitat til Overhørt uten å logge inn. Sitatet lagres som `pending` og vises ikke før noen med tilgangen `overheard` har godkjent det. Avviste sitater blir liggende som `rejected`, så de ikke kommer inn igjen ubemerket, og kan slettes.

Vi lagrer ikke hvem som sendte inn, verken bruker eller IP. Sitater handler om folk i miljøet, så det skal ikke kunne spores hvem som skrev dem. Godkjenning før publisering er prisen for det: uten avsender er det ingen å holde ansvarlig, og et sitat kan henge ut noen.

For å stoppe spam er innsendingen begrenset til fem sitater i timen per IP. IP-en brukes bare som nøkkel i cachen og forsvinner etter en time. Mangler `x-forwarded-for`, deler alle samme nøkkel.

Tilgangen `overheard` (`view`, `update`, `delete`, `manage`) gis til styret og Webba gjennom seeden. Godkjenning skjer på `/overhort/godkjenning`, som bruker `GET /api/overheard/review`, `PATCH /api/overheard/:id` og `DELETE /api/overheard/:id`. Lenken dit står på profilsiden for dem som har tilgangen.

Kode: `apps/api/src/routes/overheard`, `packages/db/src/schema/overheard.ts`, `apps/web/src/routes/overhort.tsx`, `apps/web/src/routes/overhort_.godkjenning.tsx`
