# 0173. Leonardo er ikke OAuth-server for andre apper

Status: godtatt

Leonardo lager ikke lenger OAuth-tokens til eksterne apper. `oauthProvider`- og `jwt`-pluginene, JWT-stien i auth-middleware, tilgangen `oauth-clients` og tabellene for klienter, tokens, samtykker og signeringsnøkler er fjernet. Ingen app brukte det, og nettsiden hadde aldri samtykkesiden det trengte. En innloggingsvei ingen bruker, er bare noe som kan angripes og må vedlikeholdes. Andre tjenester som skal snakke med API-et, bruker API-nøkler ([ADR-0099](0099-api-nokler-eget-register.md)). Erstatter ADR-0090, ADR-0091 og ADR-0092.

## Konsekvenser

Skal en ekstern app logge inn med Leonardo igjen, må OAuth-serveren bygges opp på nytt med samtykkeside på nettsiden. Migrasjonen sletter tabellene, så klienter og tokens som fantes, er borte.
