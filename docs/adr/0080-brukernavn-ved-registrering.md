# 0080. Brukernavn ved registrering: studentadresse bestemmer, ellers kan man velge selv

Status: godtatt

Ved registrering med `@stud.ntnu.no` er brukernavnet lokaldelen og ingenting annet, fordi en senere Feide-innlogging finner kontoen på det. Med privat adresse er lokaldelen standard, men personen kan velge et eget (3–30 tegn, punktum/bindestrek/understrek tillatt). Mønsteret er bredere med vilje: å fjerne punktum ville gjort `ola.nordmann` til `olanordmann`, som ligner NTNU-formatet og lettere kolliderer med en ekte student. Betrodde kallere bruker det strenge NTNU-mønsteret (`[a-z0-9]{1,15}`).

Kode: `packages/auth/src/index.ts` (STUD_NTNU_EMAIL_PATTERN, SELF_CHOSEN_USERNAME_PATTERN, USERNAME_PATTERN, `hooks.before`, `username({ usernameValidator })`)

## Konsekvenser

- Unikhet sjekkes manuelt i vår `before`-hook. Better Auth kaller alle before-hooks med den _opprinnelige_ konteksten, så username-pluginens egen hook ser `username === undefined` og hopper over sjekken. Uten vår sjekk blir kollisjon en databasefeil og 500.
- `usernameValidator` overstyres fordi standarden avviser `-`, som selvregistrering deler ut.
