# 0082. Fullført passordreset regnes som verifisert e-post

Status: godtatt

Reset-tokenet finnes bare i en e-post sendt til adressen, så en fullført reset beviser innboksen. Vi setter derfor `emailVerified = true` i `onPasswordReset` i stedet for å kreve en egen verifiseringsmail i tillegg. Samtidig nullstilles `passwordSource`, så «velg passord»-banneret slutter å vise.

Kode: `packages/auth/src/index.ts` (`emailAndPassword.onPasswordReset`), `packages/auth/src/session-user.ts` (`passwordState`)

## Konsekvenser

`passwordSource = 'migrated'` (et tilfeldig passord ingen kjenner) gjelder bare kontoer flyttet fra et tidligere system, og kan fjernes. Selve verifiseringsregelen skal stå.
