# 0148. Spør Vipps før en plass tas fra noen, og forleng fristen bare én gang

Status: godtatt

Når betalingsfristen går ut, spør vi Vipps hva som faktisk skjedde. Vi stoler ikke på vår egen rad, for webhooken kan komme for sent, bli borte, eller komme samtidig med sjekken. Å gjette feil betyr at vi kansellerer en plass noen har betalt for. Lepton gjør det samme (`reconcile_orders_from_vipps`). Svaret blir ett av fire:

- **paid**: Betalingen registreres, og medlemmet beholder plassen.
- **live**: Det finnes en åpen checkout. Vipps lukker den selv etter 10 minutter.
- **unknown**: Vipps svarer ikke. Betalingen flagges også som `provider_unreachable`, så en arrangør ser at utfallet bygger på en gjetning.
- **dead**: Ingenting er betalt.

Ved `live` og `unknown` forlenger vi fristen med 12 minutter, og bare én gang. Den ene forlengelsen registreres med et betinget oppdateringskall på `deadline_extended_at`. Uten taket kunne et medlem holdt plassen for alltid ved å starte en ny checkout hver gang timeren gikk.

Ved `dead` blir påmeldingen **kansellert**, ikke flyttet til ventelista, og den øverste på ventelista rykker opp.

Kall til Vipps skjer aldri inne i en databasetransaksjon. Hvert kall er opptil tre rundturer til Vipps. Da låsene på påmeldingene ble holdt mens vi ventet på Vipps, gikk nettsiden ned (13.08.2026).

Kode: `apps/api/src/lib/event/payment.ts` (`reconcileWithProvider`, `ProviderVerdict`, `grantDeadlineExtension`, `handlePaymentExpiration`, `PAYMENT_DEADLINE_EXTENSION_MS`), `packages/db/src/schema/event.ts` (`deadlineExtendedAt`, `paymentFlag`)

## Konsekvenser

- Selve kanselleringen må bruke et betinget oppdateringskall på _påmeldingen_ (`status = registered`). Vipps-spørringen skjer før transaksjonen, så to timer-kjøringer kan ellers begge komme fram og flytte opp to fra ventelista. Betingelsen ligger på påmeldingen og ikke på betalingsraden, fordi raden kan være merket `failed` allerede mens plassen fortsatt er holdt.
- Status `AUTHORIZED` blir capturet her også, akkurat som i webhooken (se [ADR-0151](0151-vipps-capture-og-refusjon.md)).
