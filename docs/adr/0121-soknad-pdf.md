# 0121. Søknads-PDF lages i minnet med innebygde vedlegg

Status: godtatt

Vedleggene ligger i privat lagring, så det finnes ingen URL @react-pdf kan hente fra; bildene legges inn som `data:`-URI-er. @react-pdf tegner bare bilder, så PDF-vedlegg legges som egne sider bakerst (ellers ville en PDF-kvittering vært usynlig i dokumentet økonomiansvarlig leser). Et vedlegg som ikke kan leses hoppes over. Den gamle portalen skrev PDF-en til en offentlig mappe og leste den tilbake; nå er den en Buffer hele veien. Ingen fonter registreres: standard Helvetica håndterer æøå via WinAnsi. Signaturboksen ligger i vanlig flyt, ikke absolutt nederst, fordi den overlappet innholdet ved mange vedlegg. Bedriftshenvendelser har ingen PDF. Beløp vises alltid med øre, fordi et utlegg er et regnskapsbilag.

Kode: `apps/api/src/lib/application/pdf/index.tsx` (loadAttachments, appendPdfAttachments, renderApplicationPdf), `apps/api/src/lib/application/pdf/styles.ts`, `apps/api/src/lib/application/labels.ts` (formatNok)
