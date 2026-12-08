# 0122. Mottakeradresser og CC til økonomiansvarlig er faste rolleadresser

Status: godtatt

Hver søknadstype sendes til faste rolleadresser på `industrielldesign.no`. Adressene følger vervet, ikke personen, og er hardkodet med vilje. CC på utlegg er ikke fritekst: bare adressen `financeEmailForGroup` gir for gruppen godtas, fordi den gamle portalen satte hva som helst klienten sendte på en utgående e-post. I dag gir den samme adresse (økonomiansvarlig i styret) for alle grupper. Hvilke gruppetyper som kan ha budsjett, og dermed vises i nedtrekkslista, er en egen liste. Styret er med fordi det har eget budsjett. Bedriftshenvendelser bruker den konfigurerbare `COMPANY_CONTACT_EMAIL`, ikke tabellen.

Kode: `apps/api/src/lib/application/recipients.ts` (recipientsByType), `apps/api/src/lib/application/groups.ts` (financeEmailForGroup, SELECTABLE_GROUP_TYPES), `apps/api/src/routes/application/create.ts`, `apps/api/src/routes/application/options.ts`
