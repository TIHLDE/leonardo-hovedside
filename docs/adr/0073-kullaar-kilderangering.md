# 0073. Lagret startår overskrives bare av en kilde med høyere rang

Status: godtatt

Startåret på en programrad har en kilde: `manual` (4) > `feide` (3) > `migrated` (2) > `derived` (1) > null (0). Upserten overskriver bare når ny kilde rangerer _høyere_, og sammenligningen ligger i SQL (`setWhere`) så ingen kaller kan omgå den. Lik rang overskriver ikke, så første svar av en gitt kvalitet står. Den gamle regelen («bare feide over assumed») lot rader med null-kilde stå uten år for alltid. Gruppene utledes alltid fra det _lagrede_ året, så en manuell korreksjon ikke angres ved neste innlogging.

Kode: `packages/auth/src/feide.ts` (startYearSourceRank, applyFeideStudyPrograms, deriveStartYear, removeCohortMembership), `apps/api/src/routes/user/study-year/update.ts`, `apps/api/src/routes/user/register.ts`

## Konsekvenser

- Et år fra Feide fryser ved ankomst (`feide` slår ikke `feide`). Bare `manual` kan rette det; derfor logges uenighet mellom Feide og kullgruppe.
- Når et `derived`-år erstattes, fjernes kullgruppen gjetningen la medlemmet i; ellers står de i to kull og `Math.max()` velger feil.
- Registrering via tjeneste skriver en `derived`-rad nettopp for at denne oppryddingen skal kunne fyre.
- Eksisterende kullår leses én gang før løkka; ellers avhenger resultatet av rekkefølgen Feide lister programmene i.
- Når Feide ikke gir år: ett kull fra kullgruppen (ikke for master), ellers når studiegruppen ble opprettet, ellers inneværende år – men bare for aktive.
