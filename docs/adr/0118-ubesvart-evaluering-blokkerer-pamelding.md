# 0118. En ubesvart evaluering blokkerer påmelding, men bare i 30 dager

Status: godtatt

Fra det gamle systemet: et medlem som deltok på et arrangement og ikke svarte på evalueringen, kan ikke melde seg på noe nytt. Det er grunnen til at arrangørene får svar i det hele tatt. Bare `attended` teller; den som ikke møtte har ingenting å evaluere og får ikke svare. Vinduet er 30 dager etter arrangementet. Den første porten droppet vinduet, og alle evalueringer migrert fra det gamle systemet tilbake til 2021 blokkerte medlemmene permanent: 299 personer var stengt ute fra all påmelding over 407 evalueringer, ingen nyere enn seks måneder. Lista sorteres nyest først, og profilen viser den samme lista som påmeldingen avviser på.

Kode: `apps/api/src/lib/form/evaluation.ts` (EVALUATION_BLOCK_DAYS, getUnansweredEvaluations), `apps/api/src/routes/user/me/evaluations/list.ts`, `apps/api/src/lib/form/service.ts` (validateAndCreateSubmission)

## Konsekvenser

For arrangementsskjemaer erstattes et tidligere svar så lenge påmeldingen ikke er stengt. Grunnskjemaer og gruppeskjemaer uten `canSubmitMultiple` avviser duplikater.
