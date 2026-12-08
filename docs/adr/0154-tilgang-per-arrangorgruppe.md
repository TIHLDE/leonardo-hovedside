# 0154. Tilgang til et arrangement sjekkes mot gruppen som arrangerer det

Status: godtatt

Et arrangement tilhører gruppen som arrangerer det. Derfor sjekkes tilgang både globalt *og* for den gruppen. Før fantes bare en global sjekk, og den åpnet alle gruppers arrangementer på én gang. En global tilgang treffer fortsatt alle grupper, så ingen mister tilgang. Har arrangementet ingen gruppe (eldre arrangementer fra Lepton), brukes den globale sjekken.

- De som kan redigere et arrangement, kan også se, gi og fjerne prikkene det gir (`EVENT_ARRANGER_PERMISSIONS`). Før krevdes en egen `events:strikes:*`. Ingen gruppeledere hadde den, så de som satte opp arrangementet fikk aldri behandlet prikkene. Lister over prikker vises bare for gruppene du har tilgang til. Har et arrangement ingen gruppe, vises ingenting, ikke alt.
- Refusjon har ingen unntak for eier. Å flytte penger krever en egen tilgang.
- Den som har laget et arrangement regnes bare som eier så lenge de er medlem av gruppen som arrangerer. `created_by_user_id` endres aldri, men medlemskap gjør det.
- Flytter du et arrangement til en annen gruppe, må du ha tilgang i den gruppen også.
- `hasPermission` sammenligner tekst nøyaktig, uten hierarki. `events:manage` gir derfor *ikke* `events:payments:view`, og alle tilganger som skal gjelde må listes opp.
- Mangler arrangementet, går forespørselen videre til handleren, så svaret blir 404 og ikke en villedende 403. Ved opprettelse sjekkes tilgangen etter at gruppen er slått opp, så en ukjent slug gir 400.

Kode: `apps/api/src/lib/event/access.ts` (`canActOnEvent`, `canActOnEventsForGroup`, `requireEventAccess`, `EVENT_ARRANGER_PERMISSIONS`, `strikePermissions`), `apps/api/src/lib/event/middleware.ts` (`isEventOwner`), `apps/api/src/routes/event/strike/*`, `apps/api/src/routes/event/payment/list.ts`, `apps/api/src/routes/event/payment/refund.ts`
