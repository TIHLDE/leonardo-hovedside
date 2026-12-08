# 0067. Campus leses av emnekodene, og er bare et inngangskrav

Status: godtatt

Noen NTNU-programmer har samme FS-kode på flere campus, og Feide har ikke noe campusfelt. Emnekodene har det: siste bokstav i stammen (`IDATT`/`IDATG`/`IDATA`). Vi bruker en fast liste med stammer (ikke regex, fordi andre koder slutter på de samme bokstavene), og flertall blant *aktive* emner (alle emner hvis Feide ikke rapporterer aktivitet). Uavklart campus slippes inn med vilje, ellers stenges nye Trondheim-studenter ute før emneregistreringen er på plass. Campus avgjør bare hvem som kommer *inn*: `confirmedCampus` skrives én gang, og en som er bekreftet i Trondheim beholder programmet selv om de senere leses som en annen campus (utveksling).

Kode: `packages/auth/src/feide.ts` (CAMPUS_COURSE_STEMS, MULTI_CAMPUS_PROGRAM_CODES, resolveCampus, partitionByCampus, confirmCampus, keepExistingMemberships)

TIHLDE-spesifikt: vurder å fjerne. Trengs bare hvis Leonardos programkoder kjøres på flere campus.
