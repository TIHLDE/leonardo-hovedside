# 0091. OAuth-leverandøren: eksplisitte scopes, én ressurs og tillatelser i tokenet

Status: erstattet av ADR-0173

- Scopes skrives ut (`openid profile email offline_access`) i stedet for pluginens standard, fordi standarden kan endre seg mellom versjoner og dette er vår kontrakt med klientene. `offline_access` gir refresh-token; uten det dør tilgangen etter en time.
- API-et er registrert som eneste ressurs, og `enforcePerClientResources: false`. Fra Better Auth 1.7 utstedes JWT bare for kjente ressurser, ellers `invalid_target` for alle klienter. Per-klient-koblinger ville ikke båret informasjon når alle klienter er egne apper.
- Tillatelsene legges i både access-token og userinfo, så klienter uten cookie vet hva brukeren kan. Userinfo virker alltid; tokenet er bare JWT når forespørselen har audience. Akseptert at de kan være utdaterte til tokenet fornyes.
- `preferred_username` sendes, fordi andre systemer kjenner medlemmer på brukernavnet, ikke på Better Auths `sub`. Utelates (ikke null) når det mangler.
- `/token` er deaktivert for at JWT-pluginen skal virke sammen med OAuth-leverandøren.

Kode: `packages/auth/src/index.ts` (oauthProvider-oppsett, preferredUsernameClaim, permissionClaims, `disabledPaths`)

## Konsekvenser

Token-prefiksene er `leonardo_…`. Endres de, slutter eksisterende tokens og klienthemmeligheter å matche.
