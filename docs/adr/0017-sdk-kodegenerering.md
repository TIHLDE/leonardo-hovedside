# 0017. SDK-typene genereres fra auth og OpenAPI ved bygg

Status: godtatt

`@leonardo/sdk` genererer typene sine i `buildStart`: sesjonstypen hentes ut av `@leonardo/auth` med ts-morph og skrives som en frittstående type, og API-typene lages med openapi-typescript. Da er auth fortsatt eneste sannhetskilde, men den genererte typen har ingen avhengigheter til workspace-pakker, så tsdown kan bake den inn i deklarasjonsfilene.

## Felle

- openapi-typescript trenger TypeScript 5 sitt JS-API, så SDK-en låser `typescript@^5.9` lokalt (TS 7 har ikke JS-API). Fjern låsen når openapi-typescript støtter TS 7.

Kode: `packages/sdk/scripts/generate-session-types.ts`, `packages/sdk/scripts/generate-openapi.ts`, `packages/sdk/tsdown.config.ts`, `packages/sdk/package.json`
