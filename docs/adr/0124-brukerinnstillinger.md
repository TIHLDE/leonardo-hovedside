# 0124. Brukerinnstillinger: de fleste har ingen rad, allergisvar har et tidspunkt, og kalendernøkkelen ligger for seg selv

Status: godtatt

## Ingen rad er normalen

Ingenting oppretter `user_settings` ved registrering. Raden kommer bare fra onboarding, migreringen fra det gamle systemet eller en oppdatering, så de fleste migrerte medlemmene og alle som ikke har fullført onboarding har ingen rad. En vanlig UPDATE traff ingenting, så å godta arrangementsreglene så ut til å virke uten å endre noe. Vi valgte upsert med plassholderverdier (`IMPLICIT_SETTINGS_DEFAULTS`) i stedet for å opprette rader for alle.

Fellene:

- Plassholderraden har `isOnboarded = false`, så den kan skilles fra et ekte svar. Onboarding overskriver den, og bare en _fullført_ onboarding blokkerer en ny.
- `allowsPhotosByDefault` er `true` fordi påmeldingen behandler manglende rad som `true`. Ellers ville det å godta reglene stille trukket tilbake fotosamtykket.
- Manglende rad betyr «har ikke godtatt reglene». Samtykke kan ikke gis av fravær.
- Alt med fremmednøkkel til `user_settings` (allergier) må kalle `ensureUserSettingsRow` først.
- `allergies` har `.default([])` i grunnskjemaet, som overlever `.partial()`. Oppdateringsskjemaet overstyrer det, ellers ville en delvis oppdatering som glemte allergiene, tømt dem.

## Allergier

- `allergies_confirmed_at` er null når medlemmet aldri har svart, også når svaret ellers ville vært «ingen». Uten feltet kan ikke en arrangør skille dem uten allergier fra dem som ikke har sett spørsmålet. Enhver oppdatering fra medlemmet med et allergifelt teller som svar, også når begge listene er tomme, og fullført onboarding teller alltid. Feltet settes bare når medlemmet lagrer selv, ikke når en admin fyller inn.
- `custom_allergies` er en tekstliste på innstillingene og ikke rader i allergikatalogen. Ellers fylles katalogen med nesten like fritekstsvar og blir ubrukelig som liste å velge fra. `allergy.curated` skiller radene vi selv har seedet fra dem som kom fra importen, og bare kuraterte rader vises i nedtrekkslista.
- Fritekst-allergier trimmes, mellomrom slås sammen og duplikater fjernes uten hensyn til store og små bokstaver, med første skrivemåte beholdt. Det må skje på serveren fordi arrangørens sammendrag teller på tvers av medlemmer, og «Nøtter», «nøtter» og «nøtter » ellers blir tre linjer.
- Allergier er det eneste i profilen en admin kan endre på vegne av et medlem (bak `users:manage`), fordi arrangører bestiller mat ut fra dem. Resten er medlemmets egne svar, og `acceptsEventRules` er et samtykke ingen kan gi for andre. Ukjente allergi-slugs avvises før noe slettes.

## Kalendernøkkel

Abonnements-URL-en bærer selve innloggingen, fordi kalenderklienter ikke kan logge inn. Den inneholder 32 tilfeldige byte (base64url). Nøkkelen ligger i egen tabell (`user_calendar_token`), fordi den skal kunne byttes uten å røre innstillingene, og fordi mange brukere ikke har noen innstillingsrad. Den lages først når brukeren ber om URL-en. To samtidige kall løses ved at det første vinner og det andre får den lagrede. Å bytte nøkkel gjør gamle abonnementer ubrukelige med en gang, og det er måten å trekke tilbake en delt URL på.

Kode: `packages/db/src/schema/user.ts` (`userSettings.customAllergies`, `allergiesConfirmedAt`, `userCalendarToken`, `allergy.curated`), `apps/api/src/db/seed/user.ts`, `apps/api/src/lib/user/settings.ts` (IMPLICIT_SETTINGS_DEFAULTS, updateUserSettings, createUserSettings, ensureUserSettingsRow, hasAcceptedEventRules, UpdateUserSettingsSchema, normalizeCustomAllergies, setUserAllergies), `apps/api/src/routes/user/me/settings/onboard.ts`, `update.ts`, `apps/api/src/routes/user/schema.ts` (allergiesConfirmedAtSchema, updateUserAllergiesInputSchema), `apps/api/src/routes/user/allergy/update-for-user.ts`, `get-for-user.ts`, `apps/api/src/lib/user/calendar-token.ts` (getOrCreateCalendarToken, regenerateCalendarToken), `apps/api/src/routes/user/me/calendar/`
