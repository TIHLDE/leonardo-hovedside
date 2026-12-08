# 0132. Tilbakemeldinger: status er moderering, innhold låses når andre har reagert, og anonym forfatter skjules i API-et

Status: godtatt

`requireAccess` slipper forfatteren gjennom på eierskap alene, så status og avvisningsgrunn sjekkes separat mot tilgang. Ellers kunne forfatteren lukket sin egen feilrapport. Tilgangen sjekkes på nytt i stedet for å utledes av `isResourceOwner`, fordi en moderator som redigerer sin egen også kommer inn som eier. Når noen andre har stemt eller svart, kan forfatteren verken endre eller slette innholdet (også når forfatteren selv er moderator), fordi de reagerte på det som sto der, og på navnet som ble vist.

## Anonymitet

- Forfatteren av en anonym tilbakemelding fjernes fra svaret på serveren, ikke i frontenden. Bare forfatteren selv og moderatorer (`feedback:update`, `feedback:delete` eller `feedback:manage`) ser hvem som skrev, fordi moderatorene skal følge opp.
- Til alle andre svarer API-et bare _om_ den som spør er forfatteren.
- Svarer forfatteren i tråden, beholder hen anonymiteten, også om hen selv er moderator. Ellers ville ett svar avslørt hvem som skrev.
- Tilbakemeldinger er anonyme som standard (se [ADR-0039](0039-tilbakemelding-en-tabell.md)).
- En tilbakemelding uten forfatter (slettet medlem) eies av ingen.

Stemmer er upsert på (tilbakemelding, bruker), og antallet telles i spørringen i stedet for å laste alle stemmeradene. Feil i varslingen etter en kommentar svelges.

Kode: `apps/api/src/routes/feedback/update.ts` (isModerating, editsContent), `apps/api/src/routes/feedback/delete.ts`, `apps/api/src/routes/feedback/vote.ts`, `apps/api/src/lib/feedback/serialize.ts` (canSeeAnonymousAuthors, serializeFeedbackItem, listFeedbackComments, selectFeedbackItems), `apps/api/src/lib/feedback/middleware.ts` (isFeedbackAuthor)

## Konsekvenser

Den første JSDoc-blokken over `canSeeAnonymousAuthors` sier at forfatteren alltid sendes med og at frontenden skjuler den («hiding the name is left to the frontend»). Det stemmer ikke med koden og testene, som skjuler forfatteren på serveren.
