# 0153. En avbrutt checkout avbrytes hos Vipps, og raden gjenbrukes

Status: godtatt

Trykker medlemmet tilbake i nettleseren i stedet for å betale, blir checkouten stående som `CREATED` hos Vipps og blokkerer en ny. Når medlemmet trykker «Betal med Vipps» igjen, spør vi derfor Vipps om status:

- Er pengene reservert eller trukket (`AUTHORIZED` eller capture): Vi svarer 409, for en ny checkout ville trukket pengene to ganger.
- Er checkouten urørt: Vi avbryter den, og den nye checkouten legges på _samme_ rad. Da beholder medlemmet fristen som allerede teller ned.
- Svarer ikke Vipps: Vi svarer 409. Det er den trygge oppførselen.

Fellene her har med samtidighet å gjøre:

- Den nye referansen settes med et betinget oppdateringskall på den referansen vi leste. Trykker noen to ganger, ville ellers begge fått en URL. Da ville penger betalt med den overskrevne referansen ikke hatt noen rad å lande på.
- Når en checkout avbrytes, sender Vipps en webhook som kan sette raden til `failed` mens den nye checkouten lages. Derfor setter vi raden tilbake til `pending`. Webhooken oppdaterer også bare raden hvis referansen fortsatt stemmer.
- Får vi en webhook for en referanse ingen rad har, svarer vi 2xx, så Vipps slutter å prøve på nytt. Det kan bare gjelde en `CREATED`-sesjon, og den har ingen penger.
- Melder noen seg av mens en checkout er åpen, spør vi Vipps på samme måte. Vet vi ikke svaret, nekter vi avmeldingen (409), for det er slettingen av påmeldingen som ikke kan angres.

Kode: `apps/api/src/routes/event/payment/create.ts`, `apps/api/src/routes/event/payment/webhook.ts`, `apps/api/src/routes/event/registration/delete.ts`, `apps/api/src/lib/vipps.ts` (`cancelPayment`)
