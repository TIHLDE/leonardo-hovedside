# 0105. Du kan bare gi tilganger du selv har, på det nivået du gir dem

Status: godtatt

Verv og gruppemedlemskap deler ut tilganger, så alt som oppretter, endrer eller tildeler dem går gjennom samme vakt (Discord-modellen): hver tilgang må du selv ha på posisjonens scope. Scopet til en gruppe holder for gruppescopede lister; den globale lista sjekkes globalt, så å ha `events:create@group:sosialen` lar deg gi det til Sosialen, ikke til hele organisasjonen. En gruppeleder har ingenting globalt og kan derfor ikke skrive den globale lista i det hele tatt.

Detaljer som er lette å «rydde bort»:

- Å tildele et verv krever både retten til å forvalte verv og alle vervets tilganger. Å gi noen medlemskap krever det samme, fordi medlemskap gir gruppas globale tilganger.
- Ved endring av scope gjelder det strengeste av gammelt og nytt scope, ellers kunne en leder nedgradert et globalt verv.
- Vakten kjøres bare når lista eller scopet endres, så å gi nytt navn til et verv fra før regelen ikke krever opprydding.
- Bare den som har `root` kan legge `root` i et verv.

Kode: `apps/api/src/lib/group/positions.ts` (canGrantPositionPermissions, canGrantGroupMembership, canAssignPosition, canManagePositions), `apps/api/src/routes/groups/positions/update.ts`, `member-permissions.ts`
