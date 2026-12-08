# 0137. Påmeldingssperrer: rolle, alumni, institutt, evaluering og «kun prioriterte»

Status: godtatt

Sperrene sjekkes i en fast rekkefølge, så medlemmet alltid får samme feilmelding. Oppslagene kjøres likevel samtidig. Om reglene er godtatt sjekkes først, fordi det er det eneste medlemmet kan gjøre noe med med en gang.

- **Rolle og alumni:** Retten til å melde seg på er tilgangen `events:registrations:create`. `member` har den, `alumni` har den ikke, og det er hele forskjellen på de to rollene. Sjekken ligger i handleren og ikke i mellomvaren, fordi `openToAlumni` må kunne slippe inn alumni på _ett_ arrangement. Alternativet var å gi dem tilgangen globalt. Rollen slås bare opp når tilgangen mangler.
- **Evaluering:** En evaluering medlemmet ikke har svart på, sperrer nye påmeldinger i 30 dager, slik det var i det gamle systemet. Uten sperren er evalueringen i praksis frivillig. Meldingen sier hvilke arrangementer det gjelder.
- **Institutt:** Instituttet leses fra medlemskap i studiegrupper, ikke fra `studyProgramMembership`. Den får bare rader fra Feide-innlogging, og importerte medlemmer har ingen. Medlemskap trekkes aldri tilbake, så et medlem kan tilhøre flere institutter. «Vet ikke» betyr nei.
- **Kun prioriterte:** De som ikke treffer en pool avvises med en gang, ikke satt på venteliste. Prikker avgjør ingenting her (se [ADR-0145](0145-prikker-i-pamelding-og-prioritering.md)).

Alle disse styrer bare påmelding. Arrangementet er fortsatt synlig for alle.

Kode: `apps/api/src/routes/event/registration/create.ts`, `apps/api/src/lib/event/institute.ts` (`getUserInstituteIds`, `isUserInInstitute`), `packages/db/src/schema/event.ts` (`openToAlumni`, `restrictedToInstituteId`)

Leonardo har bare ett institutt (IPD), så institutt-sperren gjør lite i dag.
