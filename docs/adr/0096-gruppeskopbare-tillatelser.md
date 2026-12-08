# 0096. Bare noen tillatelser gir mening holdt for én gruppe

Status: godtatt

En tillatelse med `@group:x` gjelder bare hvis ressursene den vokter har en eiergruppe API-et kan sjekke mot (arrangementer, skjemaer, roller, noen søknadstyper, grupper). Andre tillatelser holdt for én gruppe filtreres bort, fordi f.eks. «nyheter for Promo» bare kan bety «nyheter for alle» – og det er det den globale tildelingen er til for. For ressurser uten gruppe der et verv likevel skal gi jobben (stillingsannonser), finnes `anyGroupScope`, som godtar tillatelsen holdt for hvilken som helst gruppe. En tildeling for én bestemt ressurs blir aldri utvidet av dette.

Kode: `packages/auth/src/rbac/permissions/registry.ts` (GROUP_SCOPABLE_PERMISSIONS), `packages/auth/src/rbac/permissions/checker.ts` (getUserPermissions, hasPermissionInAnyGroupScope, getPermissionGroupScopes), `apps/api/src/middleware/access.ts` (`anyGroupScope`)

## Konsekvenser

Legges en ny ressurs med eiergruppe til, må tillatelsene inn i `GROUP_SCOPABLE_PERMISSIONS`; ellers virker gruppetildelinger stille ikke.
