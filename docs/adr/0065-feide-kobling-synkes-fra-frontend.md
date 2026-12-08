# 0065. Kobling av Feide til eksisterende konto fullføres av siden brukeren lander på

Status: godtatt

Når en innlogget bruker kobler Feide, skriver Better Auth kontoraden og redirecter uten å lage ny sesjon. Synk-hooken finner brukeren via den nye sesjonen, så ved kobling har den ingen å synke. Fem medlemmer ble stående uten studieprogram, campus og kull etter kobling. Løsningen er at `/koble-feide` kaller `POST /account-link/sync`, som kjører samme `syncFeideForUser` for sesjonen den har. Endepunktet er idempotent og fungerer også som reparasjonsverktøy.

Kode: `apps/api/src/routes/account-link/sync.ts` (accountLinkSyncRoute), `packages/auth/src/feide.ts` (syncFeideForUser, NoFeideAccountError)

## Konsekvenser

- Endepunktet bruker `requireAuthAllowPending`, fordi en bruker som venter på godkjenning nettopp kan bli godkjent av synken.
- Feil fra Feide gir 502 og en melding om at dataene hentes ved neste innlogging. Koblingen i seg selv er allerede vellykket.
