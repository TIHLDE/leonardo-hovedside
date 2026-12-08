# 0110. Studieretning og kull leses fra gruppene, med én felles rangering

Status: godtatt

Studier finnes to steder: `studyProgramMembership` (bare skrevet ved Feide-innlogging, så de fleste medlemmene mangler rad) og `STUDY`/`STUDYYEAR`-gruppene (som nesten alle har fra Lepton-importen). Vi leser fra gruppene. Å lese tabellen er det som fikk søknads-PDF-en til å signere nesten alle med bare brukernavnet.

Et medlem kan ha flere studiegrupper, og Postgres returnerer rader i vilkårlig rekkefølge, så noen som hadde byttet studie ble vist et tilfeldig av dem. Rangeringen er derfor fast: 1) gruppen matcher en ekte rad i `study_program` (gruppen `fondsforvalter` har type `STUDY` uten å være et studium), 2) Feide sier «aktiv» > ukjent > «ikke aktiv», 3) senest startår (ukjent sist), 4) master før bachelor, så slug. Kullet følger studiet som vinner, ellers høyeste kullgruppe.

Den samme rangeringen finnes både i TypeScript (`deriveStudyFromGroups`) og i SQL (`DISTINCT ON` i brukerlista). De må holdes like, ellers viser profilen og admin-lista ulike studier for samme person.

Kode: `apps/api/src/lib/user/study.ts` (deriveStudyFromGroups, outranks, loadStudyGroupRows, listMemberStudyPrograms), `apps/api/src/routes/user/list.ts` (studyProgram-subquery)

## Konsekvenser

`StudyVerification` (`active`/`inactive`/`stale`/`unverified`) er bare informasjon; ingenting gates på den. `hasActiveStudyProgram` krever positivt bevis og returnerer `false` når Feide aldri har svart. Joinen mot `study_program` er LEFT JOIN med vilje: kullgrupper har ikke noe studieprogram.
