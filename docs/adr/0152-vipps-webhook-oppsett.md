# 0152. Vipps-webhooken: hemmeligheten lagres i databasen, og oppsettet stopper aldri oppstarten

Status: godtatt

Vipps viser webhook-hemmeligheten én gang, når webhooken registreres, og aldri igjen. Før lå den bare i Redis. Da mistet vi den ved hver deploy og registrerte en ny webhook. Vipps erstatter ikke gamle registreringer og fjerner ikke duplikater. Taket er 25 per hendelsestype, og over det feiler registreringen. I testmiljøet hadde seks like registreringer hopet seg opp. Vi har derfor bestemt dette:

- Hemmeligheten lagres i tabellen `vipps_webhook`.
- Ved registrering sletter vi andre registreringer mot _vår egen_ URL. Webhooks med andre URL-er rører vi ikke, for samme salgsenhet kan ha integrasjoner vi ikke kjenner til.
- `setupWebhooks` kjøres uten `await` før `Bun.serve`. Før lå den med `await` foran. Når den kastet en feil (Vipps nede, utløpte nøkler eller taket på 25), levde prosessen videre og Docker så en frisk container, men porten svarte ikke.
- Webhooken er ikke det eneste som setter en betaling til betalt. Vipps sender medlemmet tilbake før webhooken kommer. Derfor spør `confirmPaymentForUser` (`POST /:eventId/payment/confirm`) Vipps direkte, så siden ikke blir stående på «venter på betaling».

Signaturen er HMAC-SHA256 og regnes ut over den rå bodyen. Les `c.req.text()` _før_ JSON-parsing, for bodyen kan bare leses én gang.

Kode: `apps/api/src/lib/vipps.ts` (`setupWebhooks`, `pruneForeignWebhooks`, `verifyVippsWebhookRequest`), `packages/db/src/schema/event.ts` (`vippsWebhook`), `apps/api/src/lib/jobs.ts` (`setupVippsWebhooks`), `apps/api/src/routes/event/payment/confirm.ts`, `apps/api/src/lib/event/payment.ts` (`confirmPaymentForUser`)
