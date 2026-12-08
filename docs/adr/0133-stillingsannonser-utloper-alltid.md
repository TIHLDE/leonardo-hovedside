# 0133. Alle stillingsannonser har frist, også «fortløpende», og utløper ved midnatt Oslo-tid

Status: godtatt

`isContinuouslyHiring` ble OR-et inn uten tidsgrense, så alle «fortløpende» annonser lå ute for alltid. Nå er det bare en etikett: frist er påkrevd ved opprettelse og kan ikke fjernes ved oppdatering, og annonsen faller ut når fristen passerer. Annonser migrert fra Lepton uten frist regnes som utløpt. En annonse vises hele fristdagen, så grensen er midnatt i Oslo, ikke serverens midnatt (som er 02:00 norsk tid og ville holdt gårsdagens annonser oppe i to timer).

Kode: `apps/api/src/routes/job/list.ts`, `apps/api/src/routes/job/schema.ts` (createJobSchema, updateJobSchema)
