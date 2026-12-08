# 0053. Logger skal ikke inneholde persondata eller hemmeligheter

Status: godtatt

Loggene går til Loki. Derfor:

- **Feil serialiseres med en tillatt-liste over felt** (`code`, `constraint`, `table`, `status`, `statusCode`). Postgres legger verdiene som kolliderte, i `error.detail` («Key (email)=(…)»), og pino kopierer alle egne felt på feilobjektet. Felt som ikke står på listen, blir droppet, også felt som legges til senere.
- **URL-er i feilmeldinger fra `fetchWithTimeout` kuttes** til `origin + pathname`. Query-strenger kan bære signerte tokens (presignerte S3-lenker), og `data:`-URL-er nevnes bare med skjemaet.
- **Klientinfo kortes ned.** Headere over 512 tegn og felt som er parset ut over 128 tegn, er nesten alltid søppel eller misbruk. Bot-klassifiseringen kjører likevel på hele headeren, så en bot-markør etter kuttet blir oppdaget.
- **Rapportskript skriver ikke persondata som standard.** `--emails` og `--keys` må slås på eksplisitt. Asset-nøkler slutter på opplasterens filnavn, som ofte er et navn.

Kode: `apps/api/src/lib/logger.ts` (`LOGGED_ERROR_FIELDS`, `serializeError`), `packages/core/src/http.ts` (`requestUrlOf`), `apps/api/src/lib/client-info.ts` (`MAX_HEADER_LENGTH`, `MAX_PARSED_LENGTH`), `apps/api/src/scripts/orphaned-assets-report.ts`, `apps/api/src/scripts/fines-eligibility-report.ts`
