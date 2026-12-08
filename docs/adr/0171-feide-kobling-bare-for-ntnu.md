# 0171. Feide kobles til eksisterende kontoer bare for NTNU-identiteter, og brukernavn kan ikke endres

Status: godtatt

En Feide-innlogging finner en gammel konto på brukernavnet (`resolveMigratedEmail`). Tidligere ble realm-delen av Feide-ID-en kastet, så en bruker med samme brukernavn ved et annet universitet traff kontoen til NTNU-studenten. Brukeren kunne også endre sitt eget brukernavn via Better Auths `/update-user`, og dermed ta brukernavnet til en student som ikke har logget inn ennå. Nå gjelder fire regler. Brukernavn hentes bare fra Feide-ID-er i realmen `ntnu.no`. En selvregistrert konto gis bare til Feide-brukeren når adressen er nøyaktig brukernavnet på `stud.ntnu.no`. Feide-e-post regnes som bekreftet bare for NTNU-adresser. `/update-user` avviser `username` og `displayUsername`.

Kode: `packages/auth/src/feide.ts` (`feideUsernameOf`, `resolveMigratedEmail`, `isNtnuAddress`), `packages/auth/src/index.ts` (`hooks.before`)

## Konsekvenser

- Feide-brukere fra andre institusjoner får ikke brukernavn automatisk, og e-posten deres kobles ikke til en eksisterende konto. Admin må koble dem for hånd ved behov.
- Vil Leonardo la medlemmer bytte brukernavn senere, må det gå gjennom en egen admin-rute, ikke `/update-user`.
