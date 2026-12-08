# 0081. Turnstile bare på registrering og glemt passord, ikke på innlogging

Status: godtatt

Roboter opprettet kontoer via det offentlige registreringsskjemaet, og glemt-passord kan brukes til å fylle noens innboks. Begge sender e-post, så de krever Turnstile. Innlogging sender ingenting, og en utfordring der er friksjon for alle medlemmer hver gang. Hvert endepunkt har sin egen `action`, så et token løst for ett skjema ikke gjelder et annet. Pluginen tar bare én `expectedAction`, så vi lager én instans per endepunkt bak én plugin-oppføring (Better Auth nøkler plugins på id).

Kode: `packages/auth/src/index.ts` (TURNSTILE_ACTIONS, turnstilePlugin)

## Konsekvenser

- Frontend må sende de samme `action`-strengene.
- Uten `turnstile`-oppsett er sjekken helt av (dev og tester). Produksjon skal ikke liste `localhost` blant tillatte vertsnavn.
