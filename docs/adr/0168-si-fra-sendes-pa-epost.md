# 0168. «Si fra» sendes på e-post og lagres ikke

Status: godtatt

Den gamle siden ba folk sende e-post til varslingsadressen. Nettsiden har nå et skjema på `/si-fra`, men meldingen går samme vei: API-et (`POST /api/whistleblowing`) sender den på e-post til varslingsorganet (leder og tillitsvalgt) og lagrer den ikke.

Meldinger om ting som har skjedd, er noe av det mest følsomme foreningen får. I databasen ville flere kunne lese dem enn varslingsorganet: Webba med root-tilgang, og den som har tilgang til sikkerhetskopiene. På e-post er det bare mottakerne som ser dem, som før.

Avsenderen er anonym. Ingen innlogging, og IP-adressen brukes bare som nøkkel for en grense på fem meldinger i timen, og glemmes etter en time. Vil avsenderen ha svar, kan hen skrive e-post eller telefon. En gyldig e-post settes som svaradresse. Feiler sendingen, får avsenderen beskjed om å sende e-posten selv, så meldingen ikke forsvinner i stillhet.

Adressen settes med `WHISTLEBLOWING_EMAIL`. Standard er varslingsadressen i `packages/core/src/env.ts`.

Kode: `apps/api/src/routes/whistleblowing`, `apps/web/src/routes/si-fra.tsx`
