# 0108. Utmeldinger lagres i en egen historikktabell, og «tidligere medlemmer» utledes fra den

Status: godtatt

`group_membership` er bare dagens medlemsliste, og radene slettes når noen går ut. Når noen fjernes fra en gruppe, skrives en rad i `group_membership_history` med start fra medlemskapet og slutt stemplet av databasens klokke (se [ADR-0029](0029-tidspunkt-uten-tidssone.md)). Å gå ut av gruppa tar også alle verv i den.

Valg i tabellen:

- Én rad per periode. Vi valgte bort en `endedAt`-kolonne på medlemskapet, fordi samme person kan gå inn og ut av en gruppe flere ganger.
- `role` er fritekst og ikke enum. Tabellen skal bare vokse og vise det som var sant da, og verdien vises bare, den sammenlignes aldri.
- En unik indeks på (bruker, gruppe, sluttdato) gjør at en ny import eller to samtidige utmeldinger ikke lager duplikater (`onConflictDoNothing`). Ingen rad skrives hvis det ikke fantes noe medlemskap, så kallet er trygt å gjenta.

«Tidligere medlemmer», både per gruppe og per bruker, holder utenfor alle som er medlem i dag (de har kommet tilbake), og bruker bare siste periode per person. Den tilbakefylte historikken fra importen har også rader for rolleendringer hos folk som aldri gikk ut, og de faller bort på samme måte.

Kode: `packages/db/src/schema/org.ts` (`groupMembershipHistory`), `apps/api/src/lib/group/index.ts` (removeUserFromGroup, removeUserPositionsInGroup), `apps/api/src/routes/groups/members/history.ts`, `apps/api/src/routes/user/get.ts`

## Konsekvenser

Historikken kjenner bare utmeldinger etter at systemet begynte å registrere dem. Den som gikk ut før det, leses som en fremmed (se `wasEverGroupMember`).
