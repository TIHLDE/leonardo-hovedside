# 0086. API-et sletter den gamle host-only-sesjonscookien når det setter en ny

Status: godtatt

Før cookien ble flyttet til foreldredomenet, var den host-only på API-verten. For nettleseren er det to ulike cookier med samme navn, og Better Auth leser den første – var det den gamle, ble medlemmet kastet ut hvert par minutter selv om sesjonen var gyldig. Ny innlogging hjalp ikke. Hver gang API-et setter en sesjonscookie med `Domain`, legges derfor til en utløpt host-only-tvilling med samme navn.

Kode: `apps/api/src/lib/auth-cookies.ts` (clearStaleHostOnlySessionCookies, expiredHostOnlyCookie)

## Konsekvenser

Et `__Secure-`-navn godtas bare med `Secure`, så slette-headeren må ha `Secure` når navnet har prefikset; ellers forkastes den og den gamle cookien lever videre.

TIHLDE-spesifikt: vurder å fjerne. En ny Leonardo-utrulling har ingen gamle host-only-cookier.
