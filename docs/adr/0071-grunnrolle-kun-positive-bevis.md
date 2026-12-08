# 0071. Grunnrollen nedgraderes bare på positive bevis

Status: godtatt

`member`/`alumni` følger Feide, men `active = false` kan bety ferdig, sluttet, permisjon, utveksling eller ikke semesterregistrert ennå. Regelen er derfor:

- Aktivt program: `member` (og `pending` blir `approved`).
- Program sett, men inaktivt: ingenting skjer i registreringsvinduene (1. aug–15. sep og 1. jan–15. feb, Oslo-tid), eller hvis noe program mangler startår. Ellers `alumni` bare hvis _alle_ programmer er forbi normert lengde.
- Tomt Feide-svar: bare `alumni` hvis vi har en programrad med `feideActive` satt (altså sett innskrevet før) og alle er forbi normert lengde. Ellers røres ingenting.

Alternativet, å stole på flagget eller telle gruppemedlemskap, satte aktive studenter (blant dem førsteårs) på `alumni` og stengte dem ute fra påmelding.

Kode: `packages/auth/src/feide.ts` (syncBaselineRoles, hasFinishedProgramme, inRegistrationWindow)

## Konsekvenser

Den som dropper ut midt i studiet beholder `member` til normert slutt. Det er den tilgivende retningen med vilje. Programrader skrevet av fadderuka-registrering eller manuell kullkorrigering har ikke `feideActive` og teller ikke som bevis.
