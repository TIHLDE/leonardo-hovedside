# 0051. Maks filstørrelse er 50 MB, og nginx må tillate minst like mye

Status: godtatt

`MAX_FILE_SIZE` er 50 MB, valgt ut fra store PDF-er (bladutgaver på nesten 40 MB). nginx sin `client_max_body_size` på API-serveren må være minst like stor. Ellers svarer nginx med 413 uten CORS-headere. Nettleseren skjuler da svaret, og brukeren ser bare en nettverksfeil i stedet for feilmeldingen fra API-et.

Størrelsen bør vurderes ut fra hva Leonardo laster opp (for eksempel porteføljer og PDF-er).

Kode: `apps/api/src/lib/asset/index.ts` (`MAX_FILE_SIZE`)
