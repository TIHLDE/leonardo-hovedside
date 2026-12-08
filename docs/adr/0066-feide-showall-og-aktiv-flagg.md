# 0066. Gruppene hentes med showAll=true, og `membership.active` er det eneste tegnet på innskrivning

Status: godtatt

Et `fc:fs:kull`-medlemskap varer en begrenset periode, så uten `showAll=true` mangler kullet helt fra tredje år, og ingen fikk studieprogram eller kull. Med `showAll=true` kommer også avsluttede medlemskap, så at en gruppe finnes betyr ikke lenger «innskrevet». Det er `membership.active` som bærer det: aktiv regnes som OR over programmets grupper, og når flere kull kommer, velges det aktive (ellers det seneste året). `feideActive` lagres på programraden ved hver innlogging, uavhengig av om startåret får oppdateres.

Kode: `packages/auth/src/feide.ts` (fetchValidStudyPrograms, parseValidStudyPrograms, pickStartYears, applyFeideStudyPrograms)

## Konsekvenser

- Programkoden ligger på ulike plasser i id-en: siste segment for `fc:fs:prg`, nest siste for `fc:fs:kull`.
- Et ugyldig år i en kullgruppe droppes med en advarsel i stedet for å kaste; før låste én dårlig gruppe medlemmet helt ute.
- `FEIDE_CHECK_MAX_AGE_DAYS = 120`: innskrivning endrer seg bare rundt 1. august og 1. januar, så en sjekk eldre enn 120 dager gjør at sesjonen får `needsFeideRefresh`.
