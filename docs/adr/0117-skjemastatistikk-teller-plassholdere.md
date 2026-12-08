# 0117. Skjemasvar og statistikk teller bare dem som hadde plass

Status: godtatt

For et arrangementsskjema teller bare svar fra deltakere med plass; ventelista svarer på påmeldingsskjemaet uten å komme. Evalueringer kan bare besvares av dem som er huket av som ankommet, så respondentene står som `attended` eller `no_show`. En sjekk på `registered` alene skjulte hvert eneste evalueringssvar. Statistikken bruker samme sett som svarlista, ellers spriker «N svar» og prosentene på samme skjema.

Kode: `apps/api/src/lib/form/service.ts` (submissionSpotHolders, calculateFormStatistics)
