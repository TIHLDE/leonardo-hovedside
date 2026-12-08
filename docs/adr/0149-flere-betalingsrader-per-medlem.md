# 0149. Et medlem kan ha flere betalingsrader. Spør alltid på tvers av dem

Status: godtatt

Et medlem kan ha flere rader i `event_payment` for samme arrangement. Det skjer når de melder seg av og på igjen, eller starter en ny checkout etter en som ble avbrutt. Køen kan ikke avbryte en timer som alt er lagt inn. Derfor må koden alltid tåle at en gammel timer går av mot en ny plass. Begge feilene under har skjedd i prod, på samme betalte arrangement:

- En gammel timer tok tilbake en ny, betalt plass. **Regel:** `hasPaidForEvent` sjekker alle radene, ikke bare raden timeren peker på.
- En gammel timer tok tilbake en plass, selv om medlemmet hadde 90 minutter igjen av den nye fristen. **Regel:** Timeren gir seg hvis det finnes en nyere rad med en `expiresAt` som ikke har gått ut. Det er `expiresAt` som avgjør, ikke status. En checkout som er startet på nytt lager også en nyere `pending`-rad, men uten egen frist. Da må den gamle timeren fortsatt håndheve fristen.

Et krav som fortsatt løper, blir gjenbrukt i stedet for å lage et nytt. Det er bare krav som ikke har gått ut som gjenbrukes. Et utløpt krav ville gitt en frist som alt har passert. Når noen melder seg av et betalt arrangement, lukkes kravet, slik at den gamle timeren ikke peker på en senere plass.

Kode: `apps/api/src/lib/event/payment.ts` (`hasPaidForEvent`, `createPaymentObligation`, `createPaymentObligations`, `handlePaymentExpiration`), `apps/api/src/routes/event/registration/delete.ts`, `apps/api/src/routes/event/registration/list.ts` (rangering: paid > pending > nyeste)

## Konsekvenser

- `eventRegistration` og `eventPayment` har ingen relasjon. Betalinger slås opp på (`eventId`, `userId`) og kobles sammen i minnet.
- `createPaymentObligations` legger timerne i køen _inne i_ transaksjonen, med vilje. Dør prosessen mellom commit og køen, blir plasser aldri tatt tilbake. En jobb fra en transaksjon som ble rullet tilbake gjør ingen skade, for handleren finner ingen rad.
