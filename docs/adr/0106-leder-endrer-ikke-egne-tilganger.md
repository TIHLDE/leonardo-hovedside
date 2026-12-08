# 0106. Lederen kan ikke endre sitt eget tilgangssett

Status: godtatt

Lederen forvalter gruppas verv og hva alle medlemmer får, men lederraden kan bare endres av noen med «Tilganger» (`roles:create` eller `groups:manage`, for gruppa eller globalt). Bakgrunn: en leder uten egne rader har alt gjennom medlemskapet, så å trimme det alle medlemmer får trimmet også lederen stille. Eskaleringsvakten hindret dem så i å gi det tilbake. En leder mistet tilgangen midt i et opptak på denne måten. Å ta raden ut av lederens hender gjør de to listene uavhengige i praksis. Lederen kan fortsatt lese sin egen rad.

Kode: `apps/api/src/lib/group/positions.ts` (canManageLeaderPermissions), `apps/api/src/routes/groups/positions/leader-permissions.ts`
