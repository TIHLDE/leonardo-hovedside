# 0038. Alle søknadstyper deler én basetabell med detaljtabeller 1:1

Status: godtatt

`application` har det som er felles: status, saksbehandler, signatur, PDF og intern kommentar. Felt som hører til én type, ligger i detaljtabeller med nøkkel på basens id. `support` og `sports_support` har akkurat samme felt og deler detaljtabell. De skilles på `type`. Henvendelser fra bedrifter (`company_contact`) har ingen innsender, men bruker samme løp for å få status, saksbehandler og innboks gratis.

Noen valg i skjemaet:

- Beløp lagres som `numeric(12,2)` og ikke som desimaltall, fordi kvitteringer er nøyaktige til øret.
- Signaturen lagres slik den var da søknaden ble sendt, og lages på serveren fra sesjonen. Den kommer aldri fra klienten.
- `event_types` og `semesters` er fritekst-lister, ikke enum. Valgene er markedsføringstekst som endrer seg, og en lagret henvendelse skal beholde ordlyden den ble sendt med.
- Statusnavn er engelske i databasen. De norske etikettene ligger i UI-et.

Kode: `packages/db/src/schema/application.ts` (`application`, `applicationTypeVariants`, `applicationExpense.amountNok`, `signature`, `applicationCompanyContact`)
