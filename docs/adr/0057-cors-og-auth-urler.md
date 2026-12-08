# 0057. CORS med eksplisitte opprinnelser

Status: godtatt

- **CORS:** forespørsler med credentials krever en eksplisitt opprinnelse, aldri `*`. Vi godtar `WEBSITE_ORIGINS`, og utenfor produksjon også `http://localhost` på alle porter (worktrees, ngrok-oppsett). `x-captcha-response` må stå i `allowHeaders`, ellers blokkerer preflight registreringen med Turnstile.
- **Turnstile** brukes bare i produksjon, også hvis nøkkelen ligger i `.env` lokalt. Godkjente vertsnavn hentes fra `WEBSITE_ORIGINS`, aldri fra localhost.
  Kode: `apps/api/src/app.ts` (`cors`), `apps/api/src/lib/ctx.ts` (`createAppContext`, `createTestAppContext`: `turnstile`)
