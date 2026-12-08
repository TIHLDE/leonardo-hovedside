# 0069. Feide-diagnostikk logger id-er og typer, aldri brukernavn

Status: godtatt

Feide-feil er usynlige i dataene (et tomt svar ser likt ut som «ikke student», et manglende scope ser likt ut som «aldri hatt brukernavn»), så synken logger mye: hvilke gruppetyper som kom, hvilke programmer campus holdt tilbake, og alltid samme ordlyd med bruker-id når en innlogging endte uten program. Loggene går til en ekstern loggtjeneste, og et brukernavn identifiserer en person der en id ikke gjør det. Derfor hentes brukernavnet bare for å avgjøre om det mangler, og for `userid_sec` logges bare type, lengde og prefikset før første kolon.

Kode: `packages/auth/src/feide.ts` (syncFeideForUser, fetchValidStudyPrograms, describeUserIdClaims, createGetUserInfo)
