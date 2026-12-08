# 0084. Medlemmer deaktiveres via Better Auths `banned`, og sletting er siste utvei

Status: godtatt

Deaktivering skrives til Better Auths egen `banned`-kolonne, fordi den allerede sjekkes ved innlogging. Da stenger auth-laget kontoen, og ingen rute trenger å huske regelen. Eksisterende sesjoner slettes i samme transaksjon, ellers virker deaktiveringen ikke før sesjonen går ut. `banExpires` er null, altså uten sluttdato (varer til noen snur den). Deaktivering bevarer påmeldinger, bøter og gruppehistorikk.

Sletting er det grove verktøyet: duplikatkonto, testbruker eller GDPR-krav. Alt annet bør deaktiveres, fordi påmeldinger og historikk henger på brukeren. Ved sletting kaskaderes alt som henger på brukeren bort, mens forfattet innhold (nyheter, arrangementer, album) får forfatter `null`. Ingen kan deaktivere eller slette seg selv, fordi det kanskje ikke finnes noen andre med tilgang til å angre.

Kode: `apps/api/src/routes/user/status/update.ts` (updateUserStatusRoute), `apps/api/src/routes/user/delete.ts` (deleteUserRoute), `apps/api/src/routes/user/list.ts` (isActive)

## Konsekvenser

`group.fines_admin_id` er den eneste referansen til en bruker som verken kaskaderer eller settes til null. Den må nulles for hånd før sletting, ellers stopper fremmednøkkelen slettingen.
