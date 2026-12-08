# 0100. Gruppetype er en varchar, og sammenlignes alltid uten hensyn til store og små bokstaver

Status: godtatt

`group.type` er en varchar, ikke `groupType`-enumen, og radene fra den første importen har store bokstaver (`STUDY`, `STUDYYEAR`, `INTERESTGROUP`, `SUBGROUP`). Vi valgte å la dataene stå og heller sammenligne med `toLowerCase()` overalt, i stedet for å migrere kolonnen til enum. Nye kullgrupper skrives med store bokstaver (`STUDYYEAR`) for å matche de importerte radene.

Kode: `apps/api/src/lib/group/index.ts` (isDerivedGroupType, isPrivateGroupType, allowsMultipleLeaders), `apps/api/src/lib/application/groups.ts` (SELECTABLE_GROUP_TYPES), `apps/api/src/lib/user/study.ts` (STUDY_GROUP_TYPES), `apps/api/src/routes/user/study/update.ts`, `apps/api/src/routes/user/study-year/update.ts`

## Konsekvenser

En ny sammenligning med `===` mot en liten-bokstav-streng vil feile stille for alle importerte grupper. Migrering til enum er det egentlige alternativet, men krever opprydding i alle rader først.
