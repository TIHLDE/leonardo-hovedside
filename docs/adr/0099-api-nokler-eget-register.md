# 0099. API-nøkler har sitt eget, lille tillatelsesregister

Status: godtatt

API-nøkler er for andre tjenester, ikke personer, og får tillatelser fra et eget hardkodet register (`users:view`, `users:create`, `email:send`, `root`) i stedet for RBAC. Nøkkelen vises én gang ved opprettelse; bare SHA-256-hashen og et kort prefiks lagres. `requireAuthOrApiKey` prøver i rekkefølge OAuth-token, API-nøkkel og sesjonscookie; cookie er med fordi webklienten bare bruker cookie.

Kode: `apps/api/src/lib/service/api-key.ts` (API_KEY_PERMISSION_REGISTRY, createApiKeyService), `apps/api/src/middleware/auth-or-api-key.ts`, `apps/api/src/routes/user/register.ts`

## Konsekvenser

- En rute bak `requireAuthOrApiKey` må selv sjekke om den vil ha nøkkel eller bruker. `POST /user/register` godtar bare nøkkel.
- Prefikset er `leonardo_`, mens doc-kommentarene fortsatt sier `photon_`.
