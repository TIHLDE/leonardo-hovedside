# 0147. Betalingsfristen er en konstant i koden, ikke en innstilling per arrangement

Status: godtatt

Den som får plass på et betalt arrangement har 2 timer på seg til å betale. Den som rykker opp fra ventelista får 12 timer, fordi opprykk kan skje midt på natta. Tidligere lå fristen i en kolonne (`payment_grace_period_minutes`). Den kunne settes til `0` via API-et, og `0` skrudde av fristen helt. Slik endte begge de betalte arrangementene i prod opp med plasser ingen måtte betale for. Kolonnen er fjernet, og vil man endre fristen, må man endre koden.

Fristen settes aldri senere enn arrangementets start. Ellers kan noen som rykker opp tre timer før start holde en ubetalt plass gjennom hele arrangementet. Har arrangementet allerede startet, får fristen ikke dette taket, for da ville kravet utløpe i samme øyeblikk som det ble laget.

Kode: `apps/api/src/lib/event/payment.ts` (`DEFAULT_PAYMENT_GRACE_MINUTES`, `WAITLIST_PROMOTION_GRACE_MINUTES`, `paymentDeadline`), `apps/api/src/routes/event/get.ts` (`paymentGracePeriodMinutes` sendes til klienten bare som informasjon)

## Konsekvenser

- `paymentGracePeriodMinutes` i svaret fra API-et er bare til visning. Ikke les den fra raden, og ikke gjør den skrivbar igjen.
