# 0077. Selvregistrerte kontoer venter på godkjenning før de er medlemmer

Status: godtatt

Hvem som helst kan registrere seg med privat e-post. `approvalStatus` har tre verdier: `null` (trenger ikke godkjenning), `pending` (venter), `approved` (godkjent av admin eller Feide). Bare `/sign-up/email` over HTTP setter `pending`; det gjøres i hooken for den ruta og ikke i en generell `user.create`-hook, fordi seeding, tester, admin-opprettelse og migrering lovlig lager andre kontoer. Godkjenning gir grunnrolle i samme transaksjon. Det finnes ingen «avgodkjenning» – deaktivering og roller dekker det.

Kode: `packages/auth/src/index.ts` (`user.additionalFields.approvalStatus`, `databaseHooks.user.create`, notifyApprovalQueue), `apps/api/src/routes/user/approve.ts`, `packages/auth/src/feide.ts` (queueForApprovalIfUnresolved, syncBaselineRoles)

## Konsekvenser

- `returned: false` på `approvalStatus`: ellers ville sign-up svart `pending` for ny adresse og `null` for opptatt, og avslørt hvilke adresser som finnes.
- En Feide-innlogging som ender uten grunnrolle settes også til `pending` (bare fra `null`), så de havner i køen i stedet for å bli usynlige. Den reverseres av seg selv: aktiv Feide-student flyttes `pending` → `approved`.
- Varsel-e-post til admin er begrenset til 10 per time per prosess (ruta er offentlig). Telleren er i minnet med vilje; litt for mange e-poster på tvers av instanser er greit.
- Feil i e-postsending svelges både ved registrering og godkjenning; kontoen/godkjenningen er det som teller.
