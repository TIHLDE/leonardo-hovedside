# 0023. Ytelsestester teller spørringer, ikke tid

Status: godtatt

Ytelsesregresjoner i resolveren og ventelista testes ved å telle databasespørringer. Tid varierer med maskinen; lokalt svarer hver spørring på mikrosekunder, i prod er hver en rundtur. Antall spørringer er en egenskap ved koden. Bakgrunn: en påmeldingsbølge på 121 personer tok 5,5 s å avgjøre fordi resolveren stilte sju spørsmål per medlem etter hverandre mens den holdt `FOR UPDATE`-låser.

## Feller

- Telleren ser bare spørringer utenfor transaksjoner; PGlite kjører transaksjoner via et eget objekt. Mål derfor funksjonene direkte, ikke gjennom resolveren.
- Tellere lapper metoder på den delte PGlite-instansen. Harnesset tar et øyeblikksbilde av metodene før testen og setter dem tilbake etterpå, også når testen feiler.
- Det som skjer før commit (det medlemmet venter på) telles separat fra varslene etterpå.

Kode: `apps/api/src/test/event/resolver-cost.test.ts`, `apps/api/src/test/event/waitlist-scaling.test.ts` (countQueries), `apps/api/src/test/config/integration/index.ts` (snapshotMethods, restoreMethods)
