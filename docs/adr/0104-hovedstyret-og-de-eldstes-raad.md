# 0104. Hovedstyret holdes for hånd, og De Eldstes Raad meldes inn automatisk én gang, men aldri ut

Status: godtatt

Hovedstyret (AU + lederne av undergruppene) ble tidligere fylt automatisk når en ledelse endret seg. Det lot hvem som helst som kunne gjøre en gruppe til undergruppe og velge lederen, sette folk inn i HS. Nå legger presidenten til og fjerner medlemmer for hånd.

De Eldstes Raad er for dem som har hatt et tillitsverv: sittende eller tidligere i hovedstyret, lederen av Forvaltningsgruppen, og riddere lagt inn for hånd. Et sete i HS eller lederskap i Forvaltningsgruppen gir plass i rådet med en gang, ikke først ved neste innlogging. `syncDeEldstesRaad` kalles derfor uten betingelser ved innmelding og rolleendring (den gjør ingenting for alle andre), og i tillegg ved innlogging som sikkerhetsnett for migrerte og gamle verv.

- Innmeldingen skjer bare én gang. En som er tatt ut for hånd, har en historikkrad i gruppa, og den holder dem ute.
- Ingenting her fjerner noen. Å miste vervet tar ikke plassen tilbake, fordi rådet er for dem som _har hatt_ vervet, og håndplukkede medlemmer er trygge.
- Feil svelges, så innloggingen aldri feiler på dette.

Kode: `packages/auth/src/de-eldstes-raad.ts` (syncDeEldstesRaad), `packages/auth/src/index.ts` (`databaseHooks.session.create.after`), `apps/api/src/lib/group/index.ts` (HS_GROUP_SLUG, addUserToGroup, updateGroupMemberRole)

TIHLDE-spesifikt: vurder å fjerne.
