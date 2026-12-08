# 0123. Bedriftshenvendelser lagres før e-post og er begrenset per avsender

Status: godtatt

Kontaktskjemaet for bedrifter er uautentisert og sender e-post, så det har en grense på 5 innsendinger i timen per klient-IP, med e-postadressen som reserve når det ikke finnes en videresendt IP (så en installasjon uten proxy ikke begrenser globalt). Henvendelsen lagres som en søknad av typen `company_contact` før e-posten sendes, og en e-postfeil skal ikke fortelle bedriften at henvendelsen gikk tapt. Arrangementstypene er en fri strengliste, ikke enum, fordi tilbudet endres mellom semestre og verdien bare vises i e-posten.

Kode: `apps/api/src/routes/company/contact.ts` (RATE_LIMIT_MAX, rateLimitKey), `apps/api/src/routes/company/schema.ts` (COMPANY_CONTACT_EVENT_TYPES)
