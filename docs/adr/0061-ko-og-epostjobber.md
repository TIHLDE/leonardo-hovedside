# 0061. E-post sendes via køen, slettes fra Redis etterpå, og legges inn samlet

Status: godtatt

- `EMAIL_JOB_OPTIONS`: 6 forsøk med eksponentiell backoff fra 1 minutt (omtrent en halvtime). Det holder til en omstart av mailserveren. `removeOnComplete`/`removeOnFail` står på, fordi jobben inneholder hele e-posten, også lenker for å nullstille passord, og den skal ikke bli liggende i Redis.
- `addBulk` / `sendEmailTemplates` finnes fordi påmeldingsløsningen lager én jobb eller e-post per medlem inne i transaksjonen som hele påmeldingen venter på låsene til. Én rundtur per medlem ville holdt låsene lenger.
- `AppContext` har to e-posttjenester: `email` (legger i køen) og `emailDelivery` (sender direkte, brukes av køarbeideren).
- I testenes inline-modus kjøres forsinkede jobber *ikke* automatisk. Testene styrer selv når de går ut, så timingen blir forutsigbar.

Kode: `packages/core/src/services/email/queue-based.ts` (`EMAIL_JOB_OPTIONS`, `sendRawEmails`), `packages/core/src/services/queue/base.ts` (`addBulk`), `packages/core/src/services/queue/in-memory.ts` (`add`), `apps/api/src/lib/ctx.ts` (`emailDelivery`)
