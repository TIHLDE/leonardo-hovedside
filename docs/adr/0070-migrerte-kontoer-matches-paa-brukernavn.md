# 0070. Første Feide-innlogging finner migrert konto via NTNU-brukernavnet

Status: godtatt

Better Auth matcher første OAuth-innlogging på e-post, men de fleste migrerte medlemmene har privat e-post mens Feide gir NTNU-adressen. Feide har autentisert brukernavnet (lokaldelen av `feide:…` i `userid_sec`), og migreringen lagret det samme som `username`. Hvis det treffer en bruker uten Feide-kobling, returnerer vi den brukerens e-post, slik at Better Auths egen e-postmatch lander riktig. Selvregistrerte kontoer med privat adresse hoppes over (de valgte brukernavnet selv og kunne ellers kapre en ekte students innlogging). Eksplisitt kobling tillater ulik e-post (`allowDifferentEmails`). Når ingenting kan verifisere brukeren, finnes `POST /account-link/help`, som sender e-post til en admin (rate-begrenset, ingenting lagres, feil skal synes).

Kode: `packages/auth/src/feide.ts` (resolveMigratedEmail, feideUsernameOf, createGetUserInfo), `packages/auth/src/index.ts` (`accountLinking.allowDifferentEmails`), `apps/api/src/routes/account-link/help.ts`

TIHLDE-spesifikt: vurder å fjerne. Gjelder kontoer migrert fra Lepton.
