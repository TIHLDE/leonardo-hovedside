# 0083. Feide-kobling til ubekreftet konto sletter passordet i stedet for å nektes

Status: godtatt

Selvregistrering skriver brukerraden før noen har bevist at de eier adressen, så hvem som helst kan registrere en annens studentadresse med eget passord. Det «armeres» når offeret selv logger inn med Feide: Better Auth kobler og setter `emailVerified = true`. Better Auths standardforsvar er å nekte koblingen (`requireLocalEmailVerified`), men det stengte ute nye studenter som ikke kan åpne NTNU-innboksen ennå, og hver ble en manuell sak. Vi tillater koblingen og sletter i stedet credential-kontoen og alle sesjoner på en ubekreftet bruker i det Feide-kontoen opprettes. Medlemmet kommer inn, angriperen får ingenting. En bekreftet konto beholder passordet.

Kode: `packages/auth/src/index.ts` (`accountLinking.requireLocalEmailVerified: false`, `databaseHooks.account.create.before`), `packages/auth/src/feide.ts` (revokeUnprovenCredentials, redirectToPasswordSetupAfterRevoke, passwordSetupRedirect)

## Konsekvenser

- Må være `account.create.before`, ikke `after`: `after` kjøres først når transaksjonen er ferdig, og da er `emailVerified` allerede satt til true – sjekken finner ingenting og gjør stille ingenting.
- Brukeren sendes til `/velg-passord?passwordRevoked=1` så de vet at passordet er borte. Overleveringen fra databasehook til `after`-hook går via et minnekart med 60 s levetid, siden de to ikke deler request-kontekst. Ved flere API-instanser kan meldingen gå tapt (ikke sikkerhetskritisk).
- Redirecten skrives ved å endre `responseHeaders`, fordi `c.redirect()` legger `location` på det samme Headers-objektet.
