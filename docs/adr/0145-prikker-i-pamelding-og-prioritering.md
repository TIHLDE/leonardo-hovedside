# 0145. Tre prikker gir lavere prioritet, ikke sperre. Betalte arrangementer gir aldri prikker

Status: godtatt

Etter retningslinjene betyr tre eller flere prikker at du havner bak de andre på ventelista og kan byttes ut på et fullt arrangement. Det er en nedprioritering, ikke en sperre. `matchesPriorityRules` («er arrangementet for deg?») tar derfor ikke med prikker. Det gjør bare `isUserPrioritized` («hvor står du i køen?»). Da de to ble blandet sammen, ble et arrangement «kun for 1. klasse» stengt (403) for en 1.-klassing med tre prikker. Prikker gjelder også navngitte personer, for å bli navngitt betyr ikke at prikkene dine er strøket. Men når en navngitt person har fått bekreftet plass, kan den ikke byttes ut.

Betalte arrangementer er helt utenfor prikksystemet. Pengene er straff nok, og man kan uansett ikke melde seg av. Skjemaet avviser at begge er skrudd på. Men eldre rader kan ha begge satt, så `!isPaidEvent` sjekkes også alle steder koden bruker prikker: ved no-show, ved sen avmelding, for ventetid ved påmelding og i resolveren (`eventEnforcesStrikes`). Ved oppdatering vurderes regelen på raden slik den blir *etter* lagring. Kallet avvises bare hvis det er kallet selv som ber om bruddet. Står bruddet i raden fra før, ryddes det bort i stedet. Ellers kunne ingen redigert seg ut av en slik rad.

Kode: `apps/api/src/lib/event/priority.ts` (`matchesPriorityRules`, `isUserPrioritized`), `apps/api/src/lib/event/strikes.ts` (`eventEnforcesStrikes`, `canRegisterBasedOnStrikes`), `apps/api/src/routes/event/update.ts` (`willBePaid`), `apps/api/src/routes/event/registration/create.ts`, `apps/api/src/lib/event/no-show.ts`

TIHLDE-spesifikt: vurder å fjerne (tallene kommer fra TIHLDEs retningslinjer for prikker. Skillet mellom «hvem er arrangementet for» og «hvor står du i køen» bør beholdes uansett).
