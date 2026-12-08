# 0101. Alle grupper er åpne unntatt private, og arkivering skjuler ingenting

Status: godtatt

En gruppe av typen `private` (for eksempel en faddergruppe) vises med navn der medlemskap listes, men selve siden, medlemslista og vervene er bare for medlemmene. Eneste vei inn utenfra er `groups:manage` (globalt eller for gruppa), slik at admin-panelet fortsatt fungerer. Arkiverte grupper er fortsatt lesbare som historikk. Gruppelista spør gjennom samme sjekk som siden (`canViewGroup`), så lista aldri tilbyr en gruppe siden avviser. Medlemslistene viser bare navn og bilde til besøkende og kontoer som venter på godkjenning. Brukernavn og studie er for godkjente medlemmer. Studie- og kullgrupper inneholder alle studentene, så de listene krever godkjent innlogging.

Kode: `apps/api/src/lib/group/index.ts` (PRIVATE_GROUP_TYPES, canViewGroup, assertGroupVisible), `apps/api/src/routes/groups/list.ts`
