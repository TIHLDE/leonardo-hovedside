# 0092. Bearer-token godtas bare som vårt eget access-token, sjekket lokalt

Status: erstattet av ADR-0173

`verifyJWTAccessToken` sjekker signatur mot vår JWKS, og at `iss` og `aud` er en base-URL vi selv ville utstedt under. I stedet for å kopiere Better Auths vertsregler spør vi `resolveBaseURL` hva en forespørsel til den verten ville fått. ID-tokens er signert med samme nøkler, så payloaden må i tillegg ha access-token-formen (`azp`, `scope`, `sid`, og ikke `nonce`/`auth_time`/`acr`). Alt annet gir `null` og fallback til cookie. Token med `sid` hydreres fra databasesesjonen; uten `sid` bygges brukeren fra claims uten databasekall.

Kode: `packages/auth/src/oauth-verify.ts` (verifyJWTAccessToken, isOwnAuthBaseURL, accessTokenPayloadSchema), `apps/api/src/middleware/auth.ts`, `apps/api/src/lib/auth.ts` (userFromClaims)

## Konsekvenser

- Autoriteten må sammenlignes nøyaktig slik den er skrevet: Better Auth kopierer `Host` ordrett, mens `URL.origin` gjør om til små bokstaver og fjerner standardport.
- Send en `Request`, ikke bare headere, til `resolveBaseURL`, slik at den faller tilbake til URL-ens vert som Better Auth gjør.
- `userFromClaims` fyller alt annet enn id/e-post/navn med nøytrale verdier. Trenger en rute flere felter, må de hentes fra databasen.
