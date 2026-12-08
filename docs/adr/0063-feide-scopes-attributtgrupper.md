# 0063. Feide-scopes må nevne attributtgruppen, ikke bare claimet

Status: godtatt

Feide gir userinfo som snittet av det klienten er godkjent for i Kundeportalen og det forespørselen ber om. Scopet `userid` alene gir claimet `userid_sec`, men som en tom liste – den fylles bare når forespørselen også ber om `userid-feide`. `groups-edu` virker fordi scopet tilfeldigvis heter det samme som attributtgruppen. Derfor står både `userid` og `userid-feide` i scope-lista.

Kode: `packages/auth/src/feide.ts` (feidePlugin, `scopes`)

## Konsekvenser

Fjernes `userid-feide`, får nye Feide-brukere ikke brukernavn, og migrerte kontoer kan ikke matches. Det feiler stille: ingen feilmelding, bare et manglende felt. Derfor logges hvilke claims som faktisk kom (se `describeUserIdClaims`).
