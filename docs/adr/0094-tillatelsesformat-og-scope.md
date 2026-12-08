# 0094. Tillatelser er strenger med valgfritt scope, og global slår alle scopes

Status: godtatt

En tillatelse er `domene:handling`, eventuelt `@scope` (`events:update@group:x`, eller en enkeltressurs som `news:update@news-<id>`). Uten scope er den global og gjelder alle scopes; med scope gjelder den bare nøyaktig det scopet. `root` gir alt. Alternativet var Discord-lignende roller uten scope, men da kunne man ikke gi en gruppe rett over sine egne arrangementer uten å gi den alle. `requireAccess` sjekker eierskap først (eier slipper forbi tillatelsessjekken), så scopet, så global tillatelse. Flere tillatelser i en liste betyr «minst én av».

Kode: `packages/auth/src/rbac/permission-parser.ts` (parsePermission, matchesPermission), `packages/auth/src/rbac/permissions/checker.ts`, `apps/api/src/middleware/access.ts` (requireAccess)

## Konsekvenser

`hasPermission` godtar bare globale tildelinger. Skal en gruppetildeling telle, må ruta bruke `scope` eller `anyGroupScope`.
