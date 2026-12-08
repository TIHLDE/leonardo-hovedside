# 0079. Andre tjenester registrerer medlemmer bare med API-nøkkel, gjennom vanlig `signUpEmail`, merket som betrodd

Status: godtatt

`POST /user/register` lar en annen tjeneste (i dag Fadderuka) opprette medlemmer. Fadderuka registrerer nye studenter i sitt eget skjema, og opprettet før kontoen i Lepton, der ingen lenger kunne godkjenne den. Ruta er en tynn innpakning rundt Better Auths `signUpEmail`, ikke en egen admin-opprettelse. Da gjelder brukernavnregler, studentadressekravet, passordregler og bekreftelsesmail likt som på nettsiden. En ekstra vei inn i brukertabellen med egne regler er hvordan systemene gled fra hverandre.

- Bare API-nøkler med `users:create` eller `root`, aldri sesjon eller OAuth-token. Ruta hopper over beviset for at personen eier adressen, og den tilliten hører til nøkkelen.
- «Betrodd» markeres med `AsyncLocalStorage` (`runTrustedSignUp`): kontoen slipper godkjenningskøen, og et oppgitt brukernavn brukes. Det kan ikke komme fra request-body, for `/sign-up/email` er offentlig, og da kunne hvem som helst kapre en students NTNU-brukernavn.
- Brukernavnet er normalt e-postens lokaldel (NTNU-brukernavnet, samme nøkkel Lepton brukte). Det kan overstyres fordi mange nye studenter ikke har fått studentadressen ennå, og da oppgir de Feide-brukernavnet.
- Kollisjon på brukernavn sjekkes eksplisitt, så tjenesten får 409 med en melding den kan vise.

Kode: `apps/api/src/routes/user/register.ts` (registerUserRoute, ALLOWED_PERMISSIONS), `packages/auth/src/index.ts` (trustedSignUpStore, runTrustedSignUp)

## Konsekvenser

- Studieprogram-slug sjekkes _før_ kontoen opprettes, fordi `signUpEmail` committer med en gang og ikke kan rulles tilbake.
- Kullet antas å være inneværende år og lagres som `derived`, så en senere Feide-innlogging kan rette det (se [ADR-0073](0073-kullaar-kilderangering.md)).
- Turnstile gjelder bare HTTP-forespørsler, så server-kallet møter ingen captcha.

TIHLDE-spesifikt: vurder å fjerne (Fadderuka og `@stud.ntnu.no`-kravet). Selve mønsteret, betrodd registrering via `AsyncLocalStorage`, er verdt å beholde hvis Leonardo får en lignende tjeneste.
