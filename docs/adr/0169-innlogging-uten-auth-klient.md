# 0169. Nettsiden logger inn med fetch mot Better Auth, uten auth-klienten

Status: godtatt

`/login` kaller Better Auth-rutene i API-et direkte med `fetch` og `credentials: "include"`: `sign-in/oauth2` for Feide, `sign-in/email` eller `sign-in/username` for passord, og `get-session` for å vite hvem som er logget inn. Vi bruker ikke `createLeonardoAuthClient` fra `@leonardo/auth/client`. Den importerer typen til hele auth-instansen, så nettsiden måtte ha tatt med API-pakkene bare for typesjekken. Vi trenger fem kall, og de er enkle å skrive selv.

Økten hentes i nettleseren etter at siden er lastet (`SessionProvider`), ikke under SSR. Informasjonskapselen ligger på API-domenet, så serveren til nettsiden ser den ikke uten å sende den videre. Det betyr at toppmenyen viser person-ikonet et øyeblikk før initialene kommer. Data som sidene henter på serveren (`apiGet` i en loader), får derimot med `Cookie`-headeren fra forespørselen. Ellers ville et arrangement bare for medlemmer gitt 404 for innloggede medlemmer. Det virker fordi informasjonskapselen settes på foreldredomenet (`crossSubDomainCookies`), så nettsiden får den også. Sider som bare er for innloggede, som `/profil`, sender videre til `/login?neste=…` når økten er tom.

Feide følger [ADR-0062](0062-feide-ingen-implisitt-registrering.md): finner ikke Better Auth noen konto, kommer brukeren tilbake til `/login?error=signup_disabled`. Siden spør om personen er ny, og starter Feide på nytt med `requestSignUp` hvis svaret er ja.

`neste` godtar bare stier på samme nettsted (`safeNext`), så lenken kan ikke sende folk videre til en annen side etter innlogging.

Kode: `apps/web/src/lib/auth.ts`, `apps/web/src/components/auth`, `apps/web/src/routes/login.tsx`, `profil.tsx`, `glemt-passord.tsx`, `nytt-passord.tsx`
