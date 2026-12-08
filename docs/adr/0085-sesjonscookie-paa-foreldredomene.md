# 0085. Sesjonscookien settes på felles foreldredomene for frontend og API

Status: godtatt

Frontend server-renderer innloggingsbeskyttede sider og må sende sesjonscookien videre til API-et. Det virker bare hvis nettleseren sender cookien til frontend-verten også, altså at cookien gjelder felles foreldredomene og ikke bare API-verten. Uten dette sender en hard refresh på en beskyttet side brukeren til innlogging. Domenet utledes fra konfigurerte URL-er, og settes aldri bredere enn to etiketter, så localhost (samme vert) er uendret.

Kode: `packages/auth/src/index.ts` (sharedParentDomain, `advanced.crossSubDomainCookies`)

## Konsekvenser

`cookiePrefix` er fortsatt `tihlde`. Å endre prefikset logger ut alle, og må gjøres før lansering.
