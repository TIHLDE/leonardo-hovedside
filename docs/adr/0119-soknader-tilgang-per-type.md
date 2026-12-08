# 0119. Hver søknadstype har sitt eget tilgangspar, og gruppescopede tilganger snevrer inn radene

Status: godtatt

Søknadstypene havner hos ulike folk (utlegg hos økonomiansvarlig, støtte hos styret, saker til styret, bedriftshenvendelser hos næringslivsansvarlig), så hver type har sitt eget `view`/`manage`-par. `applications:view`/`applications:manage` er alle-typer-tilgangen for root og admin. Bedriftshenvendelser ligger helt utenfor, under `company-contact:*`, så søknadstilgang ikke gir kontaktskjema-innboksen.

Utlegg og støttesøknader har en `groupSlug`, så en tilgang scopet til en gruppe gir bare den gruppas søknader. For typer uten eiergruppe ignoreres en gruppescopet tilgang i stedet for å behandles som global. Lista filtrerer på «type OG en av mine grupper» for begrensede typer og bare type for de andre; alt annet ville enten lekket en annen gruppes utlegg eller skjult hele innboksen.

Middleware kan bare sjekke at brukeren ser *en eller annen* type; typesjekken per rad skjer i handleren etter at raden er lastet. Uten tilgang svarer vi 404, ikke 403, så id-en ikke bekreftes. Den interne merknaden vises bare for saksbehandlere.

Kode: `apps/api/src/lib/application/access.ts` (permissionsByType, GROUP_OWNED_TYPES, visibleApplicationAccess, accessCovers), `apps/api/src/lib/application/service.ts` (groupSlugsByType), `apps/api/src/routes/application/get.ts` (authorizeApplicationRead), `list.ts`, `update-status.ts`, `serialize.ts`

TIHLDE-spesifikt: vurder å fjerne (typene utlegg, støtte, idrettslagsstøtte, sak til HS og ministertitlene er TIHLDE sine; mønsteret per type kan beholdes).
