# 0035. Et verv kan ha flere innehavere, og navn er ikke unike

Status: godtatt

`group_position` har ikke unike navn per gruppe, og `group_position_holder` har paret (verv, bruker) som primærnøkkel. To økonomiansvarlige deler derfor ett verv i stedet for to like verv som må holdes i synk for hånd. Fordi navnet ikke er unikt, må seeden sjekke selv om vervet finnes. `scope` (`group`/`global`) avgjør om tilgangene gjelder i gruppen eller overalt. `globalPermissions` på et gruppeverv dekker rettigheter som ikke har noen gruppe å avgrense til, og den er alltid tom på et globalt verv. Lederens tittel er en etikett (`group.leaderTitle`), ikke et eget verv. Da slipper vi at samme person vises to ganger med tilganger som må synkes.

Kode: `packages/db/src/schema/org.ts` (`groupPosition`, `groupPositionHolder`, `groupPositionScope`, `group.leaderTitle`), `apps/api/src/db/seed/org.ts` (`syncHsPositions`)
