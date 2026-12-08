# 0075. Studie- og kullgrupper er en projeksjon av Feide: synken bare legger til, og vanlige gruppe-ruter kan ikke endre dem

Status: godtatt

Medlemmets studium finnes to steder: som studieprogram (fra Feide) og som en `study`- og en `studyyear`-gruppe, som prioritetspuljene velger på. Feide er fasit, og gruppene er en projeksjon. Medlemskapet bygges om fra Feide ved hver innlogging (`syncDerivedStudyGroups`). Programmet og gruppa har samme slug, så det trengs ingen oppslagstabell. Kullgrupper er rene merkelapper og opprettes ved behov. Studiegrupper er kuraterte (navn, bilde) og opprettes aldri av kode.

En manuell endring ville enten blitt satt tilbake stille eller motsagt det NTNU rapporterer. Derfor nekter de vanlige medlemsrutene (legg til, fjern, endre rolle) å røre disse gruppene, uansett hvem som spør. De eneste godkjente veiene inn er de egne korreksjonsrutene for studie og kull (se [ADR-0111](0111-manuell-korreksjon-av-studie-og-kull.md)). Grupper som Feide holder ved like kan heller ikke arkiveres, fordi synken ville fortsatt å melde folk inn i en gruppe ingen skal se.

Synken fjerner aldri en gruppe når noen slutter («én gang medlem, alltid medlem»). Gruppene samler alle som noen gang har tatt studiet, alumni inkludert, så medlemskap i en studiegruppe betyr ikke «studerer nå». Se [ADR-0112](0112-boter-tilgang-folger-medlemskap.md) for hvor det får følger.

Kode: `packages/auth/src/feide.ts` (syncDerivedStudyGroups), `apps/api/src/lib/group/index.ts` (DERIVED_GROUP_TYPES, isDerivedGroupType, isArchivableGroup), `apps/api/src/routes/groups/members/add.ts`, `remove.ts`, `update.ts`, `apps/api/src/routes/user/study/update.ts`, `apps/api/src/routes/user/study-year/update.ts`

## Konsekvenser

- `group.type` er en varchar med store bokstaver fra migreringen, ikke `groupType`-enumen. Sammenlign uten å skille store og små bokstaver, og skriv `STUDYYEAR` med store (se [ADR-0100](0100-gruppetype-varchar-store-bokstaver.md)).
- Admin-korreksjon av studium _erstatter_ studiegruppa (i motsetning til synken), men rører ikke `studyProgramMembership`, som er Feides bevis på innskrivning.
- `type = 'STUDY'` beviser ikke at det er et studium; brukerlista rangerer på join mot `study_program`.
