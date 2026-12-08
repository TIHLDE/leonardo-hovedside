# 0028. Relasjoner i Drizzle v2: begge ender oppgitt, fast rekkefølge, og retningen er viktig

Status: godtatt

Alle relasjoner oppgir både `from` og `to`, så ingenting er avhengig av at Drizzle selv parer sidene. Hver skjemafil definerer relasjonene sine som en `defineRelationsPart` nederst i filen, fordi en part leser tabellene i det øyeblikket den lages. Unntaket er `auth.ts`, som er generert og ikke importerer noe. `defineRelations` må stå først i `relations`, fordi en spread erstatter hele oppføringen for en tabell, og en tabell kan bare ha relasjoner i én part.

`user.settings` er definert fra brukersiden med vilje. Noen kontoer har ingen settings-rad, og `approvalStatus` leses sammen med settings på hver `get-session`. Starter spørringen i settings-tabellen, leses en manglende rad stille som «godkjent».

Kode: `packages/db/src/relations.ts` (`relations`, `user.settings`)
