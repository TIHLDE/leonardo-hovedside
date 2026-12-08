# 0150. Systemet refunderer aldri automatisk. Det er arrangøren som bestemmer

Status: godtatt

Kommer et prioritert medlem inn og tar plassen til noen som har betalt, beholder den som mister plassen betalingen sin. Rykker de opp igjen, trenger de da ikke betale på nytt og rekke en ny frist. Når arrangementet starter, gjelder ikke den grunnen lenger. Men om pengene skal tilbake, bestemmer gruppen som arrangerer, ikke en cron-jobb. Derfor får arrangørene ved start en liste over alle som har betalt uten å ha plass, både de på ventelista og de som er kansellert.

Dette følger av samme regel:

- Et medlem kan ikke melde seg av en plass de har betalt for (400). De må kontakte arrangøren.
- Får vi en betaling for en påmelding som er kansellert eller borte, flagger webhooken den som `paid_without_spot`. Vi flagger ikke betalere på ventelista, for der er det meningen at de skal ha betalt.
- Et arrangement med betalinger som er `paid` eller `refunded` kan ikke slettes (409). Betalingsradene slettes sammen med arrangementet, og da ville vi mistet oversikten over penger som er flyttet.
- Refusjon krever `events:payments:refund`. Det holder ikke å ha laget arrangementet. Refusjonen reserveres med et betinget oppdateringskall, slik at to admins ikke kan refundere to ganger. Feiler kallet til Vipps, frigjøres reservasjonen.
- Når pengene først har gått tilbake, får varselet om refusjonen ikke feile kallet. Ellers settes raden tilbake til `paid`, og vi mister sporet av refusjonen.

Kode: `apps/api/src/lib/event/payment-review.ts` (`notifyOrganizersOfPaymentsWithoutSpot`), `apps/api/src/routes/event/payment/webhook.ts`, `apps/api/src/routes/event/payment/refund.ts`, `apps/api/src/routes/event/delete.ts`, `apps/api/src/routes/event/registration/delete.ts`, `apps/api/src/lib/event/payment.ts` (`reverseEventPayment`, `flagPayment`)
