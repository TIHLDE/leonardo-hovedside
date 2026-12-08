# 0146. Prikker varer i 20 dager med frysperioder. No-show-prikker gis bare når noen er sjekket inn

Status: godtatt

En prikk er aktiv i 20 dager som ikke er frosset. Om sommeren (10.05–15.08) og om vinteren (29.11–09.01) står klokka stille. Grensen regnes ut som et fikspunkt. Strekkes vinduet bakover, kan det ta med nye frysperioder, så vi gjentar utregningen til den står stille. Grensene er i UTC, med vilje, for timepresisjon spiller ingen rolle når prikker telles i dager. Én prikk gir 3 timers ventetid etter at påmeldingen åpner. To eller flere gir 12 timer.

No-show gir 2 prikker, men bare når minst én på arrangementet er sjekket inn. Uten innsjekk kan vi ikke skille de som kom fra de som ikke kom. Da lar vi arrangementet stå ubehandlet til en senere kjøring, i stedet for å gi alle prikk. Det ses bare 14 dager tilbake. `issueStrike` er idempotent per arrangement, så jobber som kjøres på nytt og manuelle prikker ikke gir dobbelt. Manuelle prikker følger samme regel: ruta avviser en ny prikk når medlemmet allerede har en for arrangementet (409), og krever at medlemmet har hatt plass (påmeldt, møtt, ikke møtt eller avmeldt). Ellers kunne en arrangør gitt hvem som helst ubegrenset med prikker. Antall prikker _summeres_ (`count`), for én rad kan være verdt flere.

Kode: `apps/api/src/lib/event/strikes.ts` (`STRIKE_ACTIVE_DAYS`, `getFreezePeriods`, `getStrikeActiveCutoff`, `canRegisterBasedOnStrikes`, `issueStrike`), `apps/api/src/lib/event/no-show.ts` (`NO_SHOW_STRIKE_COUNT`, `NO_SHOW_LOOKBACK_DAYS`, `processEventNoShows`)

Frysperiodene, ventetidene og antall prikker må bekreftes av styret. Regelen om at minst én må være sjekket inn før no-show-prikker gis, er et generelt vern og skal stå.
