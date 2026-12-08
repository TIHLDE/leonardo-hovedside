# 0055. Klientens IP hentes fra X-Forwarded-For, telt fra høyre

Status: godtatt

Hver proxy legger til adressen den fikk forespørselen fra. Bare de siste `TRUSTED_PROXY_COUNT` oppføringene er skrevet av proxyer vi kjører selv (nginx = 1), og den lengst til venstre av dem er klienten. Leser vi første oppføring, kan hvem som helst velge sin egen logget IP. Dette forutsetter at API-et bare kan nås gjennom nginx (`BINDING_IP_ADDRESS` på loopback). Ellers må tallet settes til 0. Tallet må økes hvis en CDN noen gang settes foran.

TCP-adressen hentes fra `c.env` (Bun-serveren) og ikke fra `getConnInfo` i `hono/bun`. Den modulen rører `Bun`-globalen allerede ved import, og det knekker testene som kjører under Node.

Kode: `apps/api/src/lib/client-info.ts` (`clientIpFromChain`, `socketAddress`), `packages/core/src/env.ts` (`TRUSTED_PROXY_COUNT`)
