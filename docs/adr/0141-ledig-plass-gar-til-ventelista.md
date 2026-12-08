# 0141. En plass som blir ledig går alltid til ventelista med en gang

Status: godtatt

Resolveren ser bare på `pending`-rader. Før ble en ledig plass derfor stående tom til noen _ny_ meldte seg på og tok den foran folk som hadde ventet i dagevis. Slik gikk det på et stort arrangement i august 2026 da kapasiteten ble økt. Nå kalles `promoteFromWaitlist` når en bekreftet plass gis fra seg, og når kapasiteten økes. Funksjonen teller selv om det faktisk er en ledig plass, så den kan kalles på alle avmeldinger. Ved økt kapasitet kalles den i en løkke til arrangementet er fullt eller ventelista er tom.

Feller:

- Hvem som rykker opp, reserveres med et betinget oppdateringskall. To lagringer samtidig kan ellers begge «flytte opp» samme person: to «du har fått plass» og en plass som står tom. Den som taper reservasjonen stopper. Den går ikke videre til nestemann.
- Kalles utenfor transaksjonen i `update.ts`. Opprykk deler ut betalingskrav og timere, og de skal ikke henge på en transaksjon som kan rulles tilbake.
- Skrus påmelding av, settes `capacity` til null. Det ser ut som et ubegrenset tak, men da skal ingen flyttes opp.
- Etter at arrangementet er slutt, kan man ikke melde seg av. Det ville byttet no-show-prikker mot én prikk, slettet oppmøtet og flyttet noen opp til et arrangement som er over.

Kode: `apps/api/src/lib/event/payment.ts` (`promoteFromWaitlist`), `apps/api/src/routes/event/update.ts` (`capacityGrew`, `stillRequiresSigningUp`), `apps/api/src/routes/event/registration/delete.ts`
