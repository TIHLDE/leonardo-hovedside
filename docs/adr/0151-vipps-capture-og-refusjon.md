# 0151. Capture med en gang ved AUTHORIZED. Sjekk refusjon før capture

Status: godtatt

`AUTHORIZED` hos Vipps betyr bare at beløpet er reservert. Reservasjonen går ut etter noen dager, og da trekkes pengene aldri. Refusjon virker også bare på beløp som er capturet. Derfor capturer vi med en gang betalingen er autorisert, både i webhooken og når fristen sjekkes. Da betyr «paid» hos oss at pengene faktisk er trukket. Alternativet var å capture ved oppmøte eller ved arrangementets start. Det ble valgt bort.

To feller:

- En refundert betaling har fortsatt `capturedAmount > 0`. Webhooken må derfor sjekke refusjon _før_ capture. Ellers kan en webhook som kommer på nytt endre en refundert betaling tilbake til `paid`.
- Hvor mye som kan refunderes, leses fra Vipps i stedet for å regnes ut. Delvis refunderte betalinger skal bare refunderes for resten.

Kode: `apps/api/src/lib/vipps.ts` (`capturePayment`, `refundPayment`), `apps/api/src/routes/event/payment/webhook.ts`, `apps/api/src/lib/event/payment.ts` (`reconcileWithProvider`, `reverseEventPayment`)

## Konsekvenser

- `receivedPaymentAt` settes bare én gang, så en webhook som kommer på nytt flytter ikke betalingstidspunktet.
