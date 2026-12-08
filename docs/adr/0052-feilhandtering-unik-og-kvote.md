# 0052. Brudd på unik-begrensning gir 409, og full bøtte gir egen melding, ikke 500

Status: godtatt

Den globale feilhandleren gjenkjenner to driftsfeil som brukeren kan gjøre noe med:

- **Brudd på unik-begrensning (`23505`) → 409.** Uten dette fikk en som registrerte seg med et brukernavn som allerede var tatt, «Internal server error» i stedet for «logg inn i stedet». Dette er et sikkerhetsnett og erstatter ikke en sjekk i ruten. Meldingen kan ikke si *hvilken* verdi som kolliderte uten å lekke kolonnenavn.
- **Full lagringsbøtte → egen melding.** Gjenkjennes på S3-feilnavnet (`QuotaExceeded`, `InsufficientStorage`) og ikke på statuskode. Ceph/RGW svarer 403 på kvote, og en vanlig `AccessDenied` 403 skal ikke havne her. Meldingen sier ikke hvilken grense som er nådd. RGW har også en grense på antall objekter, og det var den som ble nådd da bøtta bare var rundt tre firedeler full.

Begge går gjennom hele `cause`-kjeden. Drizzle pakker feilen fra driveren inn i `DrizzleQueryError`, så `code` ligger aldri på feilen vi får.

Kode: `apps/api/src/lib/errors.ts` (`isUniqueViolation`, `isStorageQuotaExceeded`, `STORAGE_FULL_ERROR_NAMES`, `globalErrorHandler`)
