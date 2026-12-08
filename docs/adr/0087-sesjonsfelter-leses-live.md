# 0087. Tillatelser og egne brukerfelter i sesjonen leses live fra databasen

Status: godtatt

`customSession` kjører ved hver `get-session` og henter tillatelser, grupper og egne felter (godkjenningsstatus, innstillinger, passordtilstand, Feide-sjekk) direkte fra databasen, uansett Better Auths cookie-cache. En cachet verdi ville åpnet vinduet der en fjernet tilgang fortsatt gjelder, og godkjenning/innstillinger endres via våre egne spørringer som Better Auths cache aldri ser. `sessionUserFields` deles mellom cookie-sesjoner og bearer-token, så rutene får samme brukerobjekt uansett innloggingsmåte.

Kode: `packages/auth/src/index.ts` (customSession), `packages/auth/src/session-user.ts` (sessionUserFields), `apps/api/src/middleware/auth.ts` (sessionFromVerifiedToken)

## Konsekvenser

`approvedAt`/`approvedBy` er admins revisjonsspor og holdes utenfor både cookie- og bearer-sesjoner.
