# 0172. Brukeradmin stopper ved brukere med høyere rolle, ikke ved likemenn

Status: godtatt

Sletting, deaktivering, grunnrolle, studie, kull og allergier på en annen bruker avvises med 403 når den andre har høyere rollerang enn deg (`userCanActOnUser`). Lik rang er lov, og det er også en bruker uten roller. Den strengere `userCanManageUser` (bare strengt under deg) kan ikke brukes her: styret og webba får admintilgangene sine fra gruppemedlemskap, ikke fra roller, og står derfor på samme rang (`member`) som alle de skal administrere. Med den strenge regelen kunne de ikke administrere noen. Det regelen stopper, er at en admin under root sletter eller sperrer en root-bruker.

Samme runde: Å tildele en rolle krever nå at du har alle tilgangene i rollen, og du kan ikke gi deg selv en rolle. API-nøkler kan bare få tilganger du selv har. `email:send` finnes ikke i RBAC, så bare root kan lage nøkler med den.

Kode: `packages/auth/src/rbac/roles/hierarchy.ts` (userCanActOnUser), `apps/api/src/lib/user/rank.ts`, `apps/api/src/lib/grant.ts`, `apps/api/src/routes/roles/assign.ts`, `apps/api/src/routes/api-key/create.ts`
