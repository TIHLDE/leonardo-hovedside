# 0057. CORS med eksplisitte opprinnelser, og auth-sider er absolutte URL-er til nettsiden

Status: godtatt

- **CORS:** forespørsler med credentials krever en eksplisitt opprinnelse, aldri `*`. Vi godtar `WEBSITE_ORIGINS`, og utenfor produksjon også `http://localhost` på alle porter (worktrees, ngrok-oppsett). `x-captcha-response` må stå i `allowHeaders`, ellers blokkerer preflight registreringen med Turnstile.
- **Turnstile** brukes bare i produksjon, også hvis nøkkelen ligger i `.env` lokalt. Godkjente vertsnavn hentes fra `WEBSITE_ORIGINS`, aldri fra localhost.
- **OAuth-sidene** (`login`, `consent`) er absolutte URL-er til _nettsiden_. Better Auth tolker en relativ sti ut fra sin egen origin. `/login` sendte folk til API-domenet, som ikke serverer sider, og ga 404. Det ble ikke oppdaget før den første OAuth-klienten fantes.

Kommentaren peker på en Kvark-rute som er fjernet fra repoet. Stien `/oauth/consent` må finnes på Leonardos nettside.

Kode: `apps/api/src/app.ts` (`cors`), `apps/api/src/lib/ctx.ts` (`createAppContext`, `createTestAppContext`: `oauth.pages`, `turnstile`)
