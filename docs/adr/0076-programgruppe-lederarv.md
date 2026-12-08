# 0076. Når et ferdig medlem fjernes fra programmets egen gruppe, går ledervervet videre

Status: godtatt

Et studieprogram kan ha en privat gruppe koblet via `study_program_id`. Aktive studenter legges inn ved innlogging; fjerning krever at medlemmet er forbi normert lengde (samme regel som grunnrollen). En privat gruppe uten leder kan ingen redigere, så ledervervet går til eldste aktive student (tidligste kull, så lengst i gruppa, så laveste bruker-id for determinisme), og botsjef følger lederen. Finnes ingen aktiv student, beholder gruppa sin gamle leder – utdatert leder er bedre enn ingen.

Kode: `packages/auth/src/feide.ts` (syncProgrammeLinkedGroups, removeFromProgrammeGroup)

TIHLDE-spesifikt: vurder å fjerne. Brukes i dag av én TIHLDE-gruppe, og botsjef-delen henger på bøter.
