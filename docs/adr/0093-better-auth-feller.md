# 0093. Kjente feller i Better Auth som koden omgår

Status: godtatt

Samlet liste over steder der koden ser rar ut fordi Better Auth oppfører seg uventet. Ikke «rydd» disse uten å sjekke at fellen er borte i versjonen vi bruker.

- **secondaryStorage som lukkede funksjoner.** Ratebegrenseren i 1.7 kaller `increment` uten `this`, så en klassemetode mistet Redis-klienten og alle ratebegrensede forespørsler ble 500 i produksjon. Hver metode pakkes i en pilfunksjon. (`secondaryStorageFrom`)
- **secondaryStorage bare når det finnes cache.** Et alltid-tilstedeværende objekt får schema-generatoren til å tro at verifiseringer ligger i cache, og `verification`-tabellen forsvinner fra generert skjema.
- **Callback-sti fra 1.7.** Generiske OAuth-leverandører bruker `/callback/:id`; den gamle `/oauth2/callback/:providerId` finnes ikke, og en sjekk mot den matcher aldri. `path` er malen, så leverandøren leses fra `params`. (`isFeideCallback`)
- **`sub` i getUserInfo.** Fra 1.7 nøkler Better Auth på ID-tokenets `sub`. Vi returnerer likevel `sub` fra userinfo, så Better Auth sammenligner og nekter innlogging hvis de er ulike (GHSA-9hm7).
- **Relativ `callbackURL` i e-postlenker** løses mot API-verten, så brukeren havner på API-et. Relative callbacks skrives om til frontend-URL. (`withFrontendCallback`)
- **Before-hooks får original kontekst**, så username-pluginens validering hopper over når vi setter brukernavnet. Se [ADR-0080](0080-brukernavn-ved-registrering.md).
- **`create.after` kjøres etter transaksjonen.** Se [ADR-0083](0083-feide-kobling-sletter-ubeviste-passord.md).

Kode: `packages/auth/src/index.ts`, `packages/auth/src/feide.ts`
