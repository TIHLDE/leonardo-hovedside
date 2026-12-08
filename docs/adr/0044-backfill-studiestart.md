# 0044. Engangs-backfill av startår: bachelor fra kull-gruppen, master fra første gang vi så dem

Status: godtatt

Backfillen gjelder bare data fra et tidligere system. En ny database har ingen slike rader.

Rader i studieprogrammet uten startår ble aldri fylt, fordi den gamle Feide-sjekken bare lot `feide` erstatte `assumed`. Backfillen bruker to regler med ulik grad av tillit. Bachelor-rader får året fra medlemmets _eneste_ kull-gruppe. Har medlemmet flere, får et menneske avgjøre. Master-rader får året fra `created_at` på medlemskapet i studiegruppen (sjekket mot rader der Feide ga et år: de aller fleste traff eksakt). Begge skrives som `derived`, så Feide eller en manuell rettelse vinner senere. Reglene er strengere enn utledningen ved innlogging, fordi en backfill har lov til å la en rad stå.

Kode: `apps/api/src/db/backfill-study-start-year.ts`
