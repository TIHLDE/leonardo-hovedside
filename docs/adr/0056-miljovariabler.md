# 0056. Miljøvariabler valideres når de leses første gang, og alle har standardverdi

Status: godtatt

`env` er en Proxy som parser med Zod første gang noen leser en verdi, ikke ved import. Alle felt har standardverdi eller er valgfrie, så parsingen kaster aldri. Dev, tester og CI fungerer uten oppsett. Til gjengjeld må kritiske ting sjekkes der de brukes (`createAuth` nekter å starte uten `AUTH_SECRET`). `.env` finnes ved å gå oppover fra cwd til repo-roten.

- **Gamle navn leses fortsatt** (`LEGACY_ENV_ALIASES`, f.eks. `BETTER_AUTH_SECRET` → `AUTH_SECRET`). Miljøet i produksjon er ikke vårt å redigere. En navneendring som bare skjer i koden, ville tatt API-et ned ved neste oppstart.
- **`WEBSITE_URL` faller aldri tilbake til localhost i produksjon.** Den bestemmer CORS-opprinnelsene, så siden ville blitt blokkert fra sitt eget API.
- **`WEBSITE_ORIGINS`** er `WEBSITE_URL` pluss ekstra opprinnelser. Bare `WEBSITE_URL` brukes til å *bygge* lenker. De andre godtas bare på vei inn. Origin-formen fjerner `/` på slutten, så en skråstrek i konfigurasjonen ikke ødelegger sammenligningen.

TIHLDE-spesifikt: vurder å fjerne. Standardverdiene peker på TIHLDE: `PRODUCTION_WEBSITE_ORIGINS` (byttet fra new.tihlde.org til tihlde.org), produksjonsverdien for `WEBSITE_URL`, `MAIL_FROM`, `COMPANY_CONTACT_EMAIL`, `ACCOUNT_APPROVAL_NOTIFY_EMAIL` og `ACCOUNT_HELP_EMAIL`. Prinsippet om å bruke rolleadresser (som følger vervet) i stedet for personlige adresser bør beholdes.

Kode: `packages/core/src/env.ts` (`env`, `parseEnv`, `LEGACY_ENV_ALIASES`, `withLegacyAliases`, `PRODUCTION_WEBSITE_ORIGINS`, `toOrigin`), `apps/api/src/test/config/website-origins.test.ts`
