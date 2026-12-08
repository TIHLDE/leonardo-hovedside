# 0170. Påmeldingen hentes på nytt i nettleseren, og reglene godtas der man melder seg på

Status: godtatt

Arrangementssiden lastes på serveren uten informasjonskapselen til API-et, så `registration` er alltid tom der. Når økten finnes, henter `RegistrationPanel` arrangementet på nytt i nettleseren og viser egen påmelding: påmeldt, venteliste med plass i køen, eller betaling som mangler.

En ny påmelding starter som `pending` og avgjøres av en jobb i API-et. Panelet spør på nytt hvert halvannet sekund, høyst åtte ganger. Tar det lenger tid, ber det brukeren laste siden på nytt.

API-et avviser påmelding (403) til man har godtatt arrangementsreglene. Vi spør ikke om dette ved innlogging, men der det trengs: panelet viser en avkrysning med lenke til `/arrangementsregler`, lagrer `acceptsEventRules` og melder på i samme trykk. Reglene på siden er skrevet ut fra det API-et faktisk gjør med prikker og betaling ([ADR-0145](0145-prikker-i-pamelding-og-prioritering.md), [ADR-0146](0146-prikkenes-levetid-og-no-show.md)). Styret må godkjenne teksten.

Melder man seg av etter fristen på et arrangement som gir prikker, må man bekrefte først. Betalte plasser kan ikke meldes av. Betaling går til Vipps med `returnUrl` tilbake til arrangementet og `?betaling=1`. Da spør panelet API-et om betalingen er fullført før det viser status, i tilfelle webhooken ikke har kommet ennå.

Kode: `apps/web/src/components/events/registration-panel.tsx`, `apps/web/src/lib/event-registration.ts`, `apps/web/src/routes/arrangementsregler.tsx`, `apps/web/src/routes/profil.tsx`
