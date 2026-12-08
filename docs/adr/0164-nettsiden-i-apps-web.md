# 0164. Nettsiden ligger i `apps/web` og bygges fra Figma

Status: godtatt

Photons frontend (`apps/kvark`) ble ikke tatt med. Leonardos nettside bygges på nytt i `apps/web` med TanStack Start, Tailwind og `@leonardo/ui`, fordi utseendet skal følge Leonardos Figma-fil og ikke TIHLDEs.

Oppsettet følger kvark der det kan: Vite, `tanstackStart()`, `#/*`-stien og `@shadcn/lint` i `apps/web/.oxlintrc.json`. Det som ikke trengs ennå er utelatt: TanStack Query, PostHog, devtools og Nitro. Nitro eller en annen server kommer med deploy-oppsettet.

Sidene som header og meny lenker til, finnes som plassholdere, så lenkene aldri gir 404. Innlogging ligger på `/login`, fordi API-et sender brukere dit ([ADR-0057](0057-cors-og-auth-urler.md)).

Kode: `apps/web`, `docs/design-system.md`
