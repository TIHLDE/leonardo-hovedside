# 0142. En prioriteringspool er én gruppe OG ett klassetrinn. Navngitte personer ligger i en egen tabell

Status: godtatt

En pool kan ha maks én gruppe og maks ett klassetrinn, og begge må stemme (OG). Et arrangement kan ha flere pooler, og det holder å treffe én av dem (ELLER). Før kunne en pool være et vilkårlig sett med grupper. Da kunne en admin lage et kriterium som ingen traff, og den rullerende regelen «1. klasse» kunne ikke uttrykkes. `classYear` regnes ut fra årskullet ved påmelding. Derfor betyr «1. klasse» fortsatt førsteårsstudenter når nye år kommer til, og ikke bare kullet som var først da poolen ble laget.

- En CHECK-regel stopper pooler uten noe kriterium, og Zod og editoren gjør det samme. En tom pool ville gitt prioritet til alle.
- Slettes gruppen, slettes hele poolen (`ON DELETE CASCADE`). Den gamle modellen fjernet én rad fra en pool med flere grupper, og gjorde den dermed _bredere_ uten at noen merket det.
- Medlemskap i en arkivert gruppe gir ingen prioritet, og poolen vises ikke.
- Navngitte personer (`priority_user`) ligger i en egen tabell og er ikke et kriterium i en pool. Kombinert med OG ville «brukeren er X» sammen med «1. klasse» betydd noe annet enn arrangøren mener. Duplikater og id-er som ikke finnes fjernes før vi skriver til databasen. Ellers gir det en 500 med fremmednøkkelfeil midt i transaksjonen.
- `onlyAllowPrioritized` krever minst én pool eller én navngitt person. Ellers er arrangementet stengt for alle uten at noen får vite det.
- `EventPriorityRules` tar pooler og personer som _ett_ objekt. Da kan ingen glemme `priorityUsers` og likevel få koden til å typesjekke.

Kode: `packages/db/src/schema/event.ts` (`eventPriorityPool`, `eventPriorityUser`), `apps/api/src/lib/event/priority.ts` (`matchesPriorityRules`, `EventPriorityRules`, `resolvePriorityUserIds`, `activeGroupsOnly`), `apps/api/src/routes/event/schema.ts` (`refinePriorityPools`)

## Konsekvenser

- `priority_pool_group` er et fryst arkiv over pooler med flere grupper fra før 2026. Ingen kode leser fra den. Fjerner man den fra skjemaet, lager `db:generate` en `DROP TABLE`, og den eneste kopien av de gamle radene forsvinner. TIHLDE-spesifikt: vurder å fjerne (en ny Leonardo-database har ingen gamle rader å bevare).
