# 0072. `member` og `alumni` er gjensidig utelukkende og byttes bare i én transaksjon

Status: godtatt

De to grunnrollene skiller seg i praksis bare på én ting: retten til å melde seg på arrangementer. Å ha begge, eller ingen, er en tilstand resten av systemet ikke forventer. Derfor har de egne ruter (`approve` og `baseline-role`) som setter den ene og fjerner den andre i samme transaksjon, i stedet for den generelle `POST /roles/:roleId/users`, som ville krevd to kall som kan lykkes halvveis. Rutene krever `users:manage`, ikke `roles:assign`, fordi dette er brukeradministrasjon og ikke en vei til å dele ut adminroller. `baseline-role` kan bare gi disse to rollene.

Selvregistrering gir ingen grunnrolle. Godkjenning gir en grunnrolle i samme transaksjon som godkjenningen og fjerner den andre. Admin velger rollen, og standard er `member`; en fast `member` ga alumni en påmeldingsrett de ikke skulle ha. E-posten sendes til slutt, og feil svelges. Det finnes ingen «avgodkjenning»; bruk deaktivering eller grunnrolle.

Kode: `apps/api/src/routes/user/baseline-role/update.ts` (updateUserBaselineRoleRoute), `apps/api/src/routes/user/approve.ts` (approveUserRoute), `apps/api/src/routes/user/schema.ts` (BASELINE_ROLES), `apps/api/src/routes/user/list.ts` (findIssues, baselineRole)

## Konsekvenser

- Feide avgjør bare på nytt ved Feide-innlogging, så en som ble ferdig for lenge siden og aldri logger inn, beholder `member` til en admin flytter dem.
- Brukerlista viser problemer som ellers er usynlige: ingen grunnrolle (gir 403 på all påmelding; en håndfull medlemmer sto slik i en hel måned uten at noe viste det), og `alumni` som motsier et kjent klassetrinn. Kontoer som venter på godkjenning flagges ikke.
- Har noen likevel begge rollene, viser brukerlista `member` (`max(role.name)`), fordi det er den som gir mest og den som gjelder.
