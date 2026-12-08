# 0138. Påmeldinger avgjøres i én låst runde per arrangement, med skriving samlet til slutt

Status: godtatt

`resolveRegistrationsForEvent` låser arrangementsraden og `pending`-radene med `FOR UPDATE`. Organisatorer som legger til folk (`admin-create`) og opprykk fra ventelista tar samme lås, så bare én av dem deler ut plasser om gangen. Låsen er grunnen til at mange ting er bygd som de er. Alt som skjer mens låsen holdes, må hele arrangementet vente på:

- Prioritering og antall prikker hentes for hele batchen og ventelista i to spørringer på forhånd. Før ble det gjort per medlem inne i løkka. En venteliste på 200 betydde titusenvis av spørringer under lås.
- Plassene (`registered`) og betalingskravene skrives i én spørring hver _etter_ løkka. 121 påmeldinger da immatrikuleringsballet åpnet tok 5,5 sekunder å avgjøre (ca. 70 ms per medlem).
- Plasser på ventelista skrives _med en gang_. Posisjonsberegningen leser ventelista fra databasen og må se dem der.
- De som får plass samles i et `Set`. Et medlem som får plass tidlig i runden kan miste den igjen til et bytte senere i samme runde.
- `event.registrations` i minnet oppdateres for hver iterasjon, også med plasser på ventelista. Ellers ville et senere bytte i samme runde gitt plassen til den nyeste av to som nettopp meldte seg på.
- Varsler samles opp og sendes først etter commit.

Kode: `apps/api/src/lib/event/resolve-registration.ts` (`resolveRegistrationsForEvent`), `apps/api/src/lib/event/priority.ts` (`loadPrioritization`), `apps/api/src/lib/event/strikes.ts` (`getStrikeCountsForUsers`), `apps/api/src/routes/event/registration/admin-create.ts`

## Konsekvenser

- Inne i en transaksjon må spørringer gå via `tx`. Spørres det via poolen ved siden av, kan det låse seg fast (deadlock) (`create.ts`, `update.ts`: `{ ...ctx, db: tx }`).
