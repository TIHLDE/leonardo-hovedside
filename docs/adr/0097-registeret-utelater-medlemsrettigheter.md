# 0097. Tillatelsesregisteret mangler noen handlinger med vilje

Status: godtatt

Noen handlinger er vanlige medlemsrettigheter og skal bare kreve innlogging, så de finnes ikke i registeret: å sende inn søknad (`applications` har ingen `create`), å lese og sende inn tilbakemelding (`feedback` har bare `update`/`delete`/`manage`), og å lese TÖDDEL-arkivet (offentlig). Kontaktskjema fra bedrifter er et eget toppdomene, ikke en søknadstype, fordi de som behandler søknader ikke skal lese bedriftshenvendelser. Bøter har ikke noe domene i det hele tatt: å gi og se bøter følger gruppemedlemskap, og en global tillatelse åpnet alle gruppers bøter samtidig.

Kode: `packages/auth/src/rbac/permissions/registry.ts` (PERMISSION_REGISTRY)

TIHLDE-spesifikt: vurder å fjerne. Søknadstypene, TÖDDEL og bøter er TIHLDE-domener; prinsippet («medlemsrettigheter står ikke i registeret») bør beholdes.
