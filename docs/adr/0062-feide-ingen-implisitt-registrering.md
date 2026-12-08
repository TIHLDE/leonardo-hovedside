# 0062. Feide-innlogging oppretter aldri konto av seg selv

Status: godtatt

En Feide-innlogging som ikke treffer noen eksisterende bruker er tvetydig: det kan være et nytt medlem, eller et migrert medlem med et annet lagret brukernavn og privat e-post. Vi slo derfor av implisitt registrering (`disableImplicitSignUp: true`). Innloggingen feiler med `signup_disabled`, frontend spør «er du ny?», og først da spilles innloggingen av på nytt med `requestSignUp`. Alternativet, å opprette brukeren stille, ga medlemmer en tom ny konto mens historikken (påmeldinger, roller) lå igjen på den gamle.

Kode: `packages/auth/src/feide.ts` (feidePlugin, `disableImplicitSignUp`)

TIHLDE-spesifikt: vurder å fjerne. Uten migrerte kontoer kan Leonardo trolig slå på implisitt registrering igjen, men da må frontendens «er du ny?»-steg fjernes samtidig.
