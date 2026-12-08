# 0139. Køen er en snarvei. Databasen er fasit, og cron rydder opp etter køen

Status: godtatt

Både påmeldinger og betalingsfrister håndteres av jobber i køen (BullMQ/Redis), og jobbene legges inn med en gang. Men Redis i prod lagrer ikke data varig, så en omstart sletter alle forsinkede jobber. Før vi hadde en cron som ryddet opp, betydde det at en ubetalt plass aldri ble tatt tilbake, og at ventelista aldri flyttet seg. Derfor har begge flytene en cron-jobb som leser databasen:

- **Påmeldinger:** Hvert 5. sekund ser cron etter `pending`-rader og sender arrangementet til _samme_ worker. Den åpner aldri en egen transaksjon ved siden av en som allerede kjører. Når API-et legger påmeldingen i køen, går det bare på beste forsøk. Svarer ikke Redis, gjelder påmeldingen likevel, og cron tar den.
- **Betalingsfrister:** Hvert 5. minutt leser cron `expires_at` og kaller _samme_ handler som køen. Handleren avbryter av seg selv hvis raden er betalt, refundert, meldt av eller erstattet av et nyere krav. Det gjør ikke noe om både jobben og cron treffer samme rad.

Vi valgte køen framfor et løst promise i request-handleren. En request skal ikke holde på en databasetilkobling mens den venter bak resolverens `FOR UPDATE`-lås. Mange slike requests samtidig tømmer tilkoblingspoolen. Bakgrunnsarbeid uten eier spant også videre i testene etter at databasen var revet ned.

Kode: `apps/api/src/lib/jobs.ts` (`startRegistrationResolverCron`, `startPaymentDeadlineSweepCron`), `apps/api/src/lib/event/resolve-queue.ts` (`enqueueRegistrationResolve`, `startRegistrationResolveWorker`), `apps/api/src/lib/event/payment-sweep.ts` (`enforceExpiredPaymentDeadlines`, `SWEEP_BATCH_SIZE`)

## Konsekvenser

- Cron-jobben for betalingsfrister har et `running`-flagg. node-cron starter neste kjøring selv om den forrige ikke er ferdig, og hver rad krever et kall til Vipps.
- Hver kjøring tar maks 100 rader, med de eldste fristene først. En rad som feiler stopper ikke resten.
- Påmeldingsjobbene kjøres én om gangen, og vi fjerner ikke duplikater. En kjøring uten ventende rader koster bare ett oppslag i en indeks.
