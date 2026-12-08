# 0128. Varsler bestemmes i transaksjonen og sendes etter commit, samlet

Status: godtatt

`sendNotification` rendrer React Email-malen og skriver en varselrad. Gjort inne i påmeldingens transaksjon holdt det `FOR UPDATE`-låsene én malrendring per berørt medlem (hele ventelista på et fullt arrangement), og ved rollback var e-posten allerede lagt i kø. Nå samles varslene (`DeferredNotifications`) og sendes etter commit. Én feil stopper ikke resten: databasearbeidet er gjort, og et medlem uten e-post har fortsatt plassen.

Sendingen skjer i så få rundturer som mulig (én insert for radene, ett oppslag for adressene, én kø-innlegging for e-post og én for push), fordi den kjører i resolverens kø-jobb, og alle som melder seg på i mellomtiden venter bak den. Ved en stor påmeldingsåpning var det rundt 620 personer. Feiler batchen, sendes én og én. Rad-id-ene lages i koden, så push kan bære id-en til sin egen rad.

Kode: `apps/api/src/lib/notification/deferred.ts` (DeferredNotifications, flushInBatch), `apps/api/src/lib/notification/push.ts` (enqueuePushNotification, enqueuePushNotifications)
