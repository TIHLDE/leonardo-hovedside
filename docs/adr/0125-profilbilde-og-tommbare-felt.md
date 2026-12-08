# 0125. Opplastet profilbilde vinner over Feide-bildet overalt, og tom streng betyr «fjern»

Status: godtatt

Opplastet avatar ligger i `user_settings.imageUrl`, mens `auth_user.image` kommer fra Feide og fra importen. Det opplastede må vinne overalt, ikke bare på profilsiden, så det leses gjennom en felles `extras`-hjelper. Identifikatorene der er rå SQL fordi relasjonsspørringer skriver om hver kolonne i en `extras` til sitt eget tabellalias.

Lenker og bilde i innstillingene: utelatt felt lar verdien stå, tom streng fjerner den og lagres som NULL. Uten det var det ingen måte å angre en lenke på. For bildet betyr tom streng «bruk Feide-bildet igjen».

Kode: `apps/api/src/lib/user/avatar.ts` (userImage, userImageExtra), `apps/api/src/lib/user/settings.ts` (clearableUrl, emptyToNull), `apps/api/src/routes/user/get.ts`
