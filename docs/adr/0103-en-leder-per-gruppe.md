# 0103. En gruppe har én leder, unntatt interessegrupper

Status: godtatt

Når noen blir leder, settes alle andre ledere ned til medlem (`demoteOtherLeaders`). Uten det ble den forrige lederen liggende med `role = "leader"`, gruppesiden viste bare den første, og den andre forsvant fra både medlemsliste og «tidligere medlemmer» uten noen knapp for å fjerne ham. Interessegrupper (`interestgroup`) kan ha flere ledere samtidig (issue #646), fordi de ofte startes av flere sammen. `SPORTSTEAM` er bevisst holdt utenfor, selv om både den og idrettsgrupper ser ut som «idrett» i grensesnittet.

Regler for den sittende lederen: lederen kan gi vervet videre, men ikke sette folk ned (unntatt en medleder i interessegruppe, så lenge gruppa beholder en leder). «Legg til medlem» kan ikke brukes til å dele ut lederrollen uten `groups:manage`. En leder som også har `groups:manage` behandles som admin, ikke som sittende leder, fordi `requireAccess` sjekker eierskap først. Hovedstyret er unntaket der neste leder kan være en som ikke er medlem ennå (presidenten velges på generalforsamlingen).

Kode: `apps/api/src/lib/group/index.ts` (demoteOtherLeaders, allowsMultipleLeaders, allowsNonMemberLeader, updateGroupMemberRole), `apps/api/src/routes/groups/members/update.ts`, `apps/api/src/routes/groups/members/add.ts`

## Konsekvenser

Verv (positions) kan også ha flere holdere etter #646. Kommentaren i `positions/create.ts` som sier at «en posisjon har én holder» er utdatert.
