# 0115. Et skjema med svar kan redigeres, men ikke slik at svar forsvinner

Status: godtatt

Spørsmål og alternativer kjennes igjen på id, så tittel, rekkefølge og «påkrevd» kan endres fritt. Det som tar svar med seg, stoppes med 409 og en norsk liste over hva som ville gått tapt: å fjerne et besvart spørsmål (svaret mister koblingen), å fjerne et valgt alternativ (cascade sletter valget) og å bytte type på et besvart spørsmål (alternativene slettes). Det gjelder også arrangementsskjemaer under påmelding. Tidligere var alternativet å nekte all redigering når skjemaet hadde svar.

Felle: en `options`-liste som mangler i payloaden sletter alle alternativene til spørsmålet, akkurat som en tom liste. En id som tilhører et annet skjema behandles som et nytt spørsmål eller alternativ, ikke som en oppdatering, ellers kunne en payload skrive om spørsmål i et skjema avsenderen ikke eier.

Kode: `apps/api/src/lib/form/service.ts` (findDestructiveFieldChanges, updateFieldsAndOptions), `apps/api/src/lib/form/exceptions.ts` (FormHasSubmissionsException), `apps/api/src/routes/form/update.ts`
