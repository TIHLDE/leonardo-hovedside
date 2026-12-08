# 0036. Studiedata fra Feide: hvor startåret kommer fra, aktiv-status og bekreftet campus

Status: godtatt

Delvis TIHLDE-spesifikt: studieprogramkodene og tallene gjelder TIHLDE. Modellen gjelder alle NTNU-linjer som bruker Feide.

- `start_year` kan være null. Feide gir ikke alltid en kull-gruppe (`fc:fs:kull`), og raden er likevel det som beviser at studenten er tatt opp. Noen programmer får aldri en kull-gruppe.
- `start_year_source` er rangert: `manual` > `feide` > `migrated` > `derived`. Bare en høyere rang skriver over. Ved lik rang blir det første svaret stående. Null betyr at året aldri ble løst. Det er med vilje for alumni, så vi ikke stempler noen som ble ferdige for lenge siden som nye førsteårsstudenter.
- `feide_active` er null når vi ikke vet. Null er ikke det samme som inaktiv, men den som trenger bevis på at noen er registrert som student, må regne null som nei. `feide_checked_at` viser hvor gammelt svaret er. Det oppdateres bare ved innlogging. Det finnes ikke noe refresh token eller `offline_access` som kan fylle inn feltet i en batch-jobb.
- `confirmed_campus` skrives én gang og betyr ikke «hvor er de nå». Et semester på utveksling skal ikke ta fra noen tilgangen.
- Studiegruppene legger bare til og sier ingenting om hvem som er student _nå_. Det som må vite det, leser `feide_active`.

Kode: `packages/db/src/schema/org.ts` (`studyYearSource`, `studyProgramMembership.startYear`, `startYearSource`, `feideActive`, `feideCheckedAt`, `confirmedCampus`), `apps/api/src/scripts/fines-eligibility-report.ts`
