# 0174. Økter leses alltid fra lageret, og Feide-tokenene er kryptert

Status: godtatt

Better Auth sin `cookieCache` lot en innlogget bruker beholde økten i opptil fem minutter etter at den var slettet. Det gjaldt også en bruker som nettopp var utestengt. Cachen er slått av, så hver forespørsel sjekker økten mot lageret. Utestengelse sletter øktene med `internalAdapter.deleteUserSessions`, som tømmer både databasen og Redis. En `delete` rett i `session`-tabellen lot økten leve videre i Redis.

Feide-tokenene lagres kryptert (`account.encryptOAuthTokens`). Alt som leser `account.accessToken`, går gjennom `feideTokenReader`, som bruker Better Auth sin egen dekryptering med samme hemmelighet. Tokens som er lagret i klartekst fra før, leses som de er og blir kryptert ved neste innlogging.

Kode: `packages/auth/src/index.ts` (`session`, `account`), `packages/auth/src/feide.ts` (`feideTokenReader`, `syncFeideForUser`), `apps/api/src/routes/user/status/update.ts`

## Konsekvenser

- Hvert kall som krever innlogging, gjør ett oppslag mot Redis (eller databasen uten Redis). Det tåler en forening på Leonardos størrelse.
- Byttes `AUTH_SECRET`, kan ikke lagrede Feide-tokens leses lenger. Medlemmene må da logge inn med Feide på nytt før synkroniseringen virker.
