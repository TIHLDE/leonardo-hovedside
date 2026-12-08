# 0089. Better Auths `/admin/*`-ruter er stengt; tilgang avgjøres av RBAC

Status: godtatt

Admin-pluginen er med for server-side `createUser` og for at utestengte (`banned`) brukere avvises ved innlogging. HTTP-rutene under `/admin/*` ville gått forbi RBAC, så de svarer 404 i `before`-hooken. Deaktivering bruker Better Auths `banned`-kolonne nettopp fordi den allerede sjekkes ved innlogging; sesjonene slettes i samme transaksjon.

Kode: `packages/auth/src/index.ts` (`hooks.before`, `admin()`), `apps/api/src/routes/user/status/update.ts`
