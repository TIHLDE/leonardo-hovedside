# 0031. Indekser følger spørringene, og sorteringsretningen må matche nøyaktig

Status: godtatt

Indeksene er lagt til etter målinger i produksjon, ikke på forhånd:

- Varsler per bruker sortert etter `created_at` (fullt søk på hver sidelasting).
- `group_membership(group_slug)` («hvem er i gruppen»), `fine(group_slug, user_id)` (gruppen først, så medlemmet) og `form_answer_option(answer_id)` (den største tabellen uten indeks).
- Primærnøklene på `event_registration` og `event_reaction` er (`user_id`, `event_id`). Da kan de ikke brukes til oppslag _per arrangement_, og det er det tabellene oftest brukes til. I august 2026 hadde `event_registration` lest 10,7 milliarder rader over 3,1 millioner sekvensielle skann, mer enn resten av databasen til sammen. Derfor finnes `registration_event_id_status_idx` på (`event_id`, `status`), med `status` fordi de mest brukte spørringene også filtrerer på den.
- `registration_pending_idx` er en _delvis_ indeks på `pending`-rader. Resolver-cron spør hvert 5. sekund, og nesten alltid er det ingen slike rader. En vanlig indeks på `status` ville vært full størrelse, og ca. 99 % av radene der trenger cron aldri.
- `strike_user_id_idx`, `payment_event_id_user_id_idx` og `reaction_event_id_idx`: disse oppslagene skannet hele tabellen hver gang.

En felle: `notification_user_id_created_at_idx` må være `DESC NULLS FIRST`. `ORDER BY created_at DESC` betyr `NULLS FIRST` i Postgres. Er indeksen bygget `DESC NULLS LAST`, kan planleggeren ikke bruke den til sorteringen. Da leser den alle radene til brukeren og sorterer dem selv, noe som ble målt til 34 ganger tregere. Kolonnen er `NOT NULL`, så forskjellen finnes bare i bokføringen, men den må stemme likevel.

Kode: `packages/db/src/schema/notification.ts` (`notification_user_id_created_at_idx`), `packages/db/src/schema/org.ts` (`group_membership_group_slug_idx`, `fine_group_slug_user_id_idx`), `packages/db/src/schema/form.ts` (`answer_option_answer_id_idx`), `packages/db/src/schema/event.ts`
