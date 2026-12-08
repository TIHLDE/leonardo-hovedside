# 0155. Arrangementer kun for medlemmer gir 404. Hvor mange som kommer er offentlig, hvem de er er ikke det

Status: godtatt

- Er arrangementet kun for medlemmer, svarer vi 404, ikke 403, til alle som ikke er medlemmer. Da lekker vi ikke at arrangementet finnes. Det gjelder også reaksjoner. Innlogget er ikke nok: En konto som venter på godkjenning ser det samme som en besøkende (`isMemberAudience`).
- Antall påmeldte og lengden på ventelista er offentlig og ligger på detaljsiden. Deltakerlista er bare for medlemmer.
- Navnet på kontaktpersonen er offentlig. E-post og `contactInfo` deles bare med godkjente medlemmer (`isMemberAudience`), så de ikke kan høstes fra de åpne sidene eller av en konto som venter på godkjenning.
- Navngitte prioriterte deles bare med de som kan redigere arrangementet. Alle andre får en tom liste, ikke et manglende felt. Sjekken kjøres bare når lista ikke er tom. Dette er den mest brukte ruta, og nesten ingen arrangementer har navngitte personer.
- Svar på meldinger til deltakerne går til kontaktpersonen på arrangementet, ikke til arrangørens egen adresse.
- E-post, betalingsstatus, plass på ventelista og bildesamtykke i påmeldingslista vises bare for de som kan administrere arrangementet.

Kode: `apps/api/src/routes/event/get.ts` (`maySeePriorityUsers`), `apps/api/src/routes/event/list.ts`, `apps/api/src/routes/event/reactions/create.ts`, `apps/api/src/routes/event/registration/list.ts`, `apps/api/src/lib/event/message.ts` (`replyTo`)
