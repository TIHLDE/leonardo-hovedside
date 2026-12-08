# 0158. Påminnelser og varsler fra cron reserveres med en tidsstempelkolonne og ser bare et begrenset tidsvindu tilbake

Status: godtatt

Alle cron-varsler reserverer jobben med et betinget oppdateringskall på en `*_sent_at`- eller `*_processed_at`-kolonne _før_ noe sendes. Da kan ikke en cron-kjøring som overlapper, eller en annen API-instans, sende det samme to ganger.

- `registrationReminderSentAt` (per arrangement) nullstilles når `registrationStart` flyttes, så en ny åpningstid får en ny påminnelse. Åpninger som allerede har passert hoppes over, så gamle arrangementer ikke sendes ut når en instans starter.
- `evaluationReminderSentAt` ligger på _påmeldingen_, ikke på arrangementet. Oppmøte registreres ofte lenge etter arrangementet. En markør på arrangementet ville da latt alle som sjekkes inn etter første kjøring være uten påminnelse, mens sperren likevel stopper dem. De som allerede har svart, merkes uten å få noe.
- `paymentReviewNotifiedAt` og `noShowProcessedAt` er markører per arrangement, så det skjer bare én gang.
- Vinduet bakover er 14 dager for no-show og gjennomgang av betalinger. For evalueringspåminnelser er det det samme som sperretiden for evalueringer (30 dager). Eldre arrangementer gir vi opp, så de ikke sjekkes på nytt for alltid.
- Når et varsel til én mottaker feiler, stopper det ikke de andre. Reservasjonen blir stående.

Kode: `apps/api/src/lib/event/registration-reminder.ts`, `apps/api/src/lib/event/evaluation-reminder.ts`, `apps/api/src/lib/event/payment-review.ts`, `apps/api/src/lib/event/no-show.ts`, `packages/db/src/schema/event.ts`, `apps/api/src/routes/event/update.ts` (`registrationStartChanged`)
