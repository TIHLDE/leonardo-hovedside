# 0159. Kalenderstrømmen skrives for hånd, med stabil UID og et hemmelig token i URL-en

Status: godtatt

Vi skriver iCalendar (RFC 5545) selv i stedet for å bruke et bibliotek. Reglene som betyr noe (escaping, linjebryting ved 75 _oktetter_ og CRLF) er samlet ett sted. Vi teller i oktetter, så «ø» og emoji ikke gjør linjene for lange. Ruta krever ikke innlogging, med vilje. Google, Apple og Outlook henter URL-en uten cookies. Brukeren identifiseres med et hemmelig token i stien.

UID må være den samme hver gang (`<eventId>@tihlde.org`). Ellers lager kalenderklientene duplikater i stedet for å oppdatere. Plasser på ventelista og `pending` markeres som foreløpige.

Kode: `apps/api/src/lib/event/ical.ts`, `apps/api/src/routes/event/calendar/feed.ts`

## Konsekvenser

- TIHLDE-spesifikt: vurder å fjerne `tihlde.org` fra UID og navnet på strømmen. Bytt domenet _før_ noen abonnerer. Endrer man det etterpå, blir alle arrangementene duplisert i kalenderne til de som abonnerer.
