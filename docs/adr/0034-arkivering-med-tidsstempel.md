# 0034. Arkivering og synlighet styres av tidspunkt, ikke av av/på-flagg

Status: godtatt

Der noe kan skjules uten å slettes, lagrer vi *når* det skjedde, ikke et boolsk flagg. `archived_at` på gruppe og nyhet svarer på «siden når», og null betyr aktiv. For gruppen er arkivering alternativet til sletting som kan angres: medlemsliste, verv, bøter og lover blir liggende, men gruppen forsvinner fra organisasjonskartet, er bare åpen for egne medlemmer, kan ikke endres og gir ingen tilganger. Bannere har ikke noe publisert-flagg i det hele tatt. De er synlige når `visibleFrom <= nå < visibleUntil`. Gruppeskjemaer har `opensAt`/`closesAt` i tillegg til bryteren `is_open_for_submissions`, og et tidspunkt som er satt, overstyrer bryteren.

Kode: `packages/db/src/schema/org.ts` (`group.archivedAt`), `packages/db/src/schema/news.ts` (`archivedAt`), `packages/db/src/schema/banner.ts` (`banner`), `packages/db/src/schema/form.ts` (`formGroupForm.opensAt`, `closesAt`)
