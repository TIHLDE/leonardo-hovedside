# 0037. Gruppen kobles til institutt og studieprogram med kolonner, ikke med kode

Status: godtatt

Delvis TIHLDE-spesifikt: institutt-oppsettet (IDI/IIK) og programmene er TIHLDEs. Leonardo må seede sine egne.

- `group.instituteId` brukes bare på studiegrupper og avgjør hvilke arrangementer som er låst til et institutt, studentene kan melde seg på. `NULL` gir aldri tilgang: et arrangement låst til et institutt slipper ingen inn uten treff.
- `group.studyProgramId` gjør at Feide-synken holder medlemslisten i takt med hvem som er registrert som student (melder inn aktive og fjerner dem som er ferdige). Det er en kolonne, så et nytt program er en ny rad og ikke en ny deploy. Den er null på `STUDY`-gruppene selv. De speiler allerede programmet ved å dele slug, og to mekanismer ville gitt synken to måter å styre samme liste på.
- `group.subtype` er den eneste måten å skille «GRUPPE» fra «IDRETTSGRUPPE» blant interessegrupper.

Kode: `packages/db/src/schema/org.ts` (`institute`, `group.instituteId`, `group.studyProgramId`, `group.subtype`), `apps/api/src/db/seed/org.ts` (`INSTITUTES`, `backfillInstitutes`)
