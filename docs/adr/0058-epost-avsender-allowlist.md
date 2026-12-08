# 0058. E-post-API-et kan bare sende fra adresser på en tillatt-liste

Status: godtatt

`POST /email/send` brukes av verktøy utenfor kodebasen med en delt nøkkel (`EMAIL_API_KEY`). Uten en tillatt-liste kunne alle med nøkkelen skrevet som hvilken som helst adresse på domenet, så avsenderen må stå i `MAIL_ALLOWED_FROM_LIST`. `MAIL_FROM` er alltid tillatt, og `MAIL_ALLOWED_FROM` legger til flere. SMTP-kontoen må uansett ha «send as»-rett (Gmail avviser resten), så listen begrenser tilgangen og gir ingen ny. `MAIL_FROM` kan ha et visningsnavn (`Navn <adresse>`). Derfor tas den rene adressen ut før sammenligningen, ellers ville den konfigurerte avsenderen feilet sin egen sjekk.

Kode: `packages/core/src/env.ts` (`MAIL_ALLOWED_FROM`, `MAIL_ALLOWED_FROM_LIST`, `toEmailAddress`), `apps/api/src/routes/email/send.ts` (requireEmailApiKey, sendEmailRoute)
