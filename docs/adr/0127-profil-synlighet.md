# 0127. Andres profil viser mindre enn egen sesjon

Status: godtatt

Ethvert innlogget medlem kan se andres profil (medlemslister lenker dit), men bare bio, lenker, studie og grupper. Kjønn, allergier og varslingsinnstillinger hører til sesjonen. E-post vises bare for deg selv og for admin med `users:view`, som ser den i brukerlista uansett. En konto som venter på godkjenning kommer bare inn på sin egen profil, fordi det er eneste vei til innstillinger og «Logg ut».

Brukersøket speiler handlingen det tjener: uten `groupSlug` kreves `users:view`/`roles:assign`; med `groupSlug` slipper gruppas leder inn for å legge til medlemmer; arrangører med `events:*` for minst én gruppe slipper inn fordi en prioritert person kan være hvem som helst på nettsiden. Hele registeret skal ikke være åpent for enhver leder.

Kode: `apps/api/src/routes/user/get.ts` (getUserRoute), `apps/api/src/routes/user/schema.ts` (userProfileSchema), `apps/api/src/routes/user/search.ts` (requireUserSearchAccess)
