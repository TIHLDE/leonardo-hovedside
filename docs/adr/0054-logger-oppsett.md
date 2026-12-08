# 0054. Loggeroppsett: NODE_ENV leses når koden kjører, og console går via pino

Status: godtatt

- `NODE_ENV` leses ved å destrukturere `process.env`. Bun bytter ut direkte `process.env.NODE_ENV` med verdien fra byggetidspunktet, og da kunne pretty-utskrift blitt sendt ut i produksjon.
- `serializeError` tar nøyaktig én parameter. Den sendes rett til `.map()`, som ellers ville gitt array-indeksen som rekursjonsdybde.
- `console.log/warn/error` overstyres til å gå gjennom pino. Feilrapporteringen pakkes i `writeLog`, så en feil mens vi logger aldri kaster en ny feil. Siste utvei er `writeSync(1, …)`.
- I produksjon skrives loggen synkront rett til stdout (`destination({ dest: 1, sync: true })`). I tester er nivået `silent`. Tester som sjekker logger, bruker sin egen logger.

Kode: `apps/api/src/lib/logger.ts` (`NODE_ENV`, `serializeError`, `writeLog`, `installErrorInterceptors`)
