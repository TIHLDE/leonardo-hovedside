# 0030. «I dag», datoer og akademisk år regnes alltid i Oslo-tid, aldri i containerens tid

Status: godtatt

API-containeren kjører i UTC. `new Date().setHours(0,0,0,0)` treffer derfor 02:00 Oslo-tid om sommeren og 01:00 om vinteren, og samme kode svarer forskjellig på en utviklers maskin. Studieåret skifter i august, så `getMonth()` ville lest juli mellom 00 og 02 natt til 1. august og lagt medlemmet i forrige kull, mens frontend i nettleseren leste august.

- All dagsgrense-logikk i API-et går gjennom `oslo-day.ts`.
- All datologikk for kull, klassetrinn og registreringsvinduer bruker `osloDateParts`. Modulen `academic-year.ts` har ingen imports fordi frontend bundler den; en import av database eller Node-moduler ville brukket frontend-bygget.
- Alt API-et formaterer for medlemmer (PDF, e-post, varsler, «åpner 12. august kl. 12:00») bruker `formatOsloDate` og `formatOsloDateTime`, ikke `toLocaleDateString`.

Unntak med vilje: Frysperiodene for prikker har grenser i UTC, fordi prikker telles i dager. iCal skrives i UTC-form (`…Z`), som formatet krever.

Kode: `apps/api/src/lib/oslo-day.ts` (`startOfTodayInOslo`, `isoDateInOslo`, `formatOsloDate`, `formatOsloDateTime`), `apps/api/src/lib/event/registration-reminder.ts` (`formatRegistrationStart`), `packages/auth/src/academic-year.ts` (osloDateParts, currentAcademicYear, computeClassYear), `packages/auth/src/feide.ts` (inRegistrationWindow)

## Konsekvenser

`computeClassYear` har ikke noe tak. Et svar over programmets lengde betyr alumnus, og det er kallerens sak å tolke.
