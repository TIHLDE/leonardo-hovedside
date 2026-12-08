# 0107. Bare administrator kan endre gruppetype

Status: godtatt

Typen bestemmer hvem som kan lede, om gruppa tar imot forespørsler, om Feide holder medlemslista og hvilken påmeldingsprioritet den gir. Det er organisasjonens valg, så en leder eller en tilgang scopet til gruppa kan ikke endre den. Uten tilgang skrives typen aldri, heller ikke når verdien er lik: sammenligningen er mot en lesing som kan være utdatert, og en omskriving ville angret en typeendring en admin gjorde i mellomtiden. Subtype vurderes mot typen gruppa ender opp med, fordi et skjema åpnet før en typeendring kan sende den gamle.

Kode: `apps/api/src/routes/groups/update.ts` (writeType, writeSubtype)
