# 0068. Feide-kontoer får brukernavnet sitt fra Feide-id-en, fylt inn ved hver synk

Status: godtatt

Better Auth lager nye OAuth-brukere med bare navn, e-post og bilde, så `username` blir null. Innlogging med passord går via brukernavn, så uten det kan medlemmet aldri bruke passord. Brukernavnet er ikke vårt å finne på: det er lokaldelen av Feide-id-en, som Dataporten har autentisert. Det fylles inn fra synken (ikke ved opprettelse), så eksisterende kontoer uten brukernavn repareres også. Er brukernavnet allerede tatt, settes ingenting – to personer med samme navn, og feil valg er verre enn ingen.

Kode: `packages/auth/src/feide.ts` (backfillUsername, feideUsernameOf, fetchFeideProfile)

## Konsekvenser

Det samme brukernavnet sendes som `preferred_username` til OAuth-klienter, fordi andre systemer kjenner medlemmer på det (se [ADR-0091](0091-oauth-tokens-scopes-og-claims.md)).
