# 0111. Studie og kull korrigeres bare gjennom egne admin-ruter

Status: godtatt

Siden studiegruppene er låst for vanlig redigering, trengs en egen vei for medlemmene Feide aldri svarer for (Lepton-importerte, eller registrert på feil studie). Valgene:

- **Studie** (`PATCH /:id/study`): erstatter den gamle `STUDY`-gruppen i stedet for å legge til, fordi ruten finnes for å si «det studiet er feil». `studyProgramMembership` røres ikke: den er Feides bevis på innskriving og kan ikke gjenskapes. En senere Feide-innlogging kan legge tilbake det NTNU rapporterer, og det er riktig når NTNU og admin er uenige. Ukjent slug er en feil, fordi studiegrupper er kuraterte.
- **Kull** (`PATCH /:id/study-year`): skriver kilden `manual`, som slår alle andre kilder i synkens konfliktvakt, så rettelsen overlever senere innlogginger. Gjelder ett program (det nåværende hvis ikke annet er oppgitt); å skrive året på alle rader visket ut forskjellen mellom bachelor- og masteropptak. Mangler programrad (Lepton-medlemmer), opprettes den. En master har ingen kullgruppe, så da røres ingen grupper. Bare kullgruppen for programmets gamle år fjernes. Kullgrupper opprettes ved behov.
- **Registrering via API**: kullet antas å være årets opptak og lagres med kilden `derived`, slik at en ekte `fc:fs:kull` fra Feide senere vinner og synken kan rydde bort den gjettede kullgruppen. Uten raden ble medlemmer liggende i to kullgrupper.

Kode: `apps/api/src/routes/user/study/update.ts` (updateStudyRoute), `apps/api/src/routes/user/study-year/update.ts` (updateStudyYearRoute), `apps/api/src/routes/user/register.ts`

TIHLDE-spesifikt: vurder å fjerne (kommentarene nevner ITBAITBEDR uten `fc:fs:kull` og fadderuka; mekanismen gjelder Leonardo også hvis Feide-synken beholdes).
