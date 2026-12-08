# 0120. En søknad lagres først, og PDF og e-post får aldri velte innsendingen

Status: godtatt

Databasen er systemet for søknader. Rekkefølgen ved innsending er: lagre rad, kreve vedleggene, lagre vedleggsrader, lage PDF, sende e-post. Feiler PDF-en, logges det og søknaden står (en ødelagt JPEG skal ikke koste et utlegg); `POST /:id/pdf/regenerate` er reparasjonsveien. Feiler e-posten, står søknaden. Bare hvis vedleggene ikke kan kreves, rulles raden tilbake.

Sikkerhet ved innsending:

- Signaturen («brukernavn: studie - år») lages av serveren fra sesjonen og studiegruppene. Den gamle portalen tok den fra skjemaet, så hvem som helst kunne signere som hvem som helst.
- Et vedlegg kan bare kreves av den som lastet det opp, og bare mens det er i staging. Ellers kunne noen legge ved en annens opplasting og lese den via vedleggsruten. Vedleggsruten serverer bare nøkler som hører til søknaden, med privat cache.
- Maks 10 vedlegg, så PDF-rendringen ikke drar titalls MB inn i minnet. Utlegg krever minst én kvittering, og en vedtakssak krever innstilling (i den gamle portalen var begge bare UI-sjekker).

Varsler: e-posten til saksbehandler er et sammendrag med lenke til dashbordet, ikke PDF og kvitteringer som vedlegg (innboksen skal ikke være arkivet). Innsender varsles bare ved endelig avgjørelse, ikke «under behandling». Bedriftshenvendelser får ingen automatisk avslagsmail.

Kode: `apps/api/src/routes/application/create.ts` (finalizeApplication), `apps/api/src/lib/application/service.ts` (buildSignature, generateApplicationPdf, claimAttachments), `apps/api/src/routes/application/files.ts`, `schema.ts`, `notify.ts`, `update-status.ts`
