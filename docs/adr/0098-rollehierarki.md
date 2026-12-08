# 0098. Roller har posisjon, og man styrer bare det som står strengt under seg

Status: godtatt

Roller er ordnet etter `position` (høyere tall er høyere rang), som i Discord. Man kan bare tildele, fjerne, flytte eller slette roller med lavere posisjon enn sin egen høyeste, og ikke endre sin egen høyeste. En ny rolle settes inn på skaperens posisjon, og skaperen og alt over skyves én opp. Man kan bare gi en ny rolle tillatelser man selv har. Den som har `root` fra en hvilken som helst kilde (også via verv) får posisjon én over toppen; ellers ville de ikke hatt noen posisjon og feilet alle hierarkisjekker.

Kode: `packages/auth/src/rbac/roles/hierarchy.ts` (getUserHighestRolePosition, userCanManageUser), `packages/auth/src/rbac/roles/crud.ts` (createRole, reorderRole, deleteRole), `apps/api/src/routes/roles/assign.ts` (requireAboveRole), `apps/api/src/routes/roles/create.ts`

## Konsekvenser

Uten denne sperren kunne et medlem av en adminrolle under root dele ut eller fjerne root-rollen.
