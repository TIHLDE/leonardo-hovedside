# 0122. Mottakeradresser og økonomiansvarlig-CC er utledet fra TIHLDEs faste rolleadresser

Status: godtatt

Hver søknadstype sendes til faste rolleadresser på `tihlde.org` (følger vervet, ikke personen), hardkodet med vilje. CC på utlegg er en tillatt-liste, ikke fritekst: bare `okonomiansvarlig.<slug>@tihlde.org` for en ekte gruppe godtas, fordi den gamle portalen satte hva som helst klienten sendte på en utgående e-post. Adressen utledes av sluggen i stedet for å lagres, så nye grupper får CC-valget automatisk (den gamle portalen hardkodet 38 adresser). Hvilke gruppetyper som kan ha budsjett (og dermed vises i nedtrekkslista) er en egen liste; Hovedstyret er med fordi det har eget budsjett. Bedriftshenvendelser bruker den konfigurerbare `COMPANY_CONTACT_EMAIL`, ikke tabellen.

Kode: `apps/api/src/lib/application/recipients.ts` (recipientsByType), `apps/api/src/lib/application/groups.ts` (financeEmailForGroup, SELECTABLE_GROUP_TYPES), `apps/api/src/routes/application/create.ts`, `apps/api/src/routes/application/options.ts`

TIHLDE-spesifikt: vurder å fjerne. Adressene må byttes eller gjøres konfigurerbare før Leonardo bruker søknadene.
