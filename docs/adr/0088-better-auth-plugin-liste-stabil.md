# 0088. Plugin-lista til Better Auth skal alltid ha samme form

Status: godtatt

Sesjons- og brukertypen som hele API-et bruker, utledes fra plugin-tuppelen via `$Infer`. En betinget plugin (`...(x ? [p] : [])`) gjør tuppelen om til en array, og da mister typen stille felter som `banned`. Derfor er Feide-pluginen og Turnstile-pluginen alltid med, og slås av inni seg: Feide får en tom provider-liste uten nøkler, Turnstile hopper over sjekken uten `turnstile`-oppsett. `customSession` må stå sist, fordi den pakker inn sesjonsformen de andre pluginene lager.

Kode: `packages/auth/src/index.ts` (createAuth `plugins`, turnstilePlugin), `packages/auth/src/feide.ts` (feidePlugin)
