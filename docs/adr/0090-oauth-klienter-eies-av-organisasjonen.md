# 0090. OAuth-klienter eies av organisasjonen, og RBAC avgjør hvem som administrerer dem

Status: godtatt

Uten `clientReference` eier den som opprettet en klient raden alene: pluginen viser bare egne klienter og nekter andre å endre, slette eller rotere. Da var `oauth-clients:*` umulig å delegere. Alle klienter får nå samme referanse, og `clientPrivileges` sjekker RBAC-tillatelser – ellers kunne enhver innlogget bruker opprette en klient. Å sette hvilke scopes en maskinklient kan gi seg selv krever `oauth-clients:manage`, fordi det er mer enn å redigere navn og redirect-URI-er.

Kode: `packages/auth/src/index.ts` (OAUTH_CLIENT_REFERENCE, OAUTH_CLIENT_ACTION_PERMISSIONS, `clientReference`, `clientPrivileges`)

## Konsekvenser

Referanseverdien er `"tihlde"`, og eksisterende rader ble flyttet med migrasjon 0084. Endres verdien, må radene migreres samtidig, ellers forsvinner alle klienter fra lista.
