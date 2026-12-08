# 0161. Studieprogrammene Feide godtar står i én liste, og testene bruker sin egen

Status: godtatt

Leonardo har ett studium: Industriell design (`MTDESIG`), et integrert femårig masterstudium i Trondheim med kullgruppe fra første år. Programmet har derfor typen `integrated`, ikke `bachelor` eller `master`, og lengden er fem år. Det påvirker når et medlem regnes som alumni.

Feide-koden ble skrevet for et oppsett med seks programmer, ett masterstudium uten kullgruppe og to programmer på flere campuser. Den logikken er beholdt, men hvilke programmer som finnes, står nå bare i `packages/auth/src/study-programmes.ts`. I produksjon er lista bare MTDESIG. Testene bytter den ut med de seks programmene i `apps/api/src/test/setup-env.ts`, så master- og campusreglene fortsatt er testet. `leonardo-programmes.test.ts` sjekker selve Leonardo-lista.

Nytt studieprogram: legg det i lista, i seeden (`apps/api/src/db/seed/org.ts`) og under riktig institutt.

Kode: `packages/auth/src/study-programmes.ts`, `packages/auth/src/academic-year.ts` (`isMasterStudySlug`, `programmeLength`), `packages/auth/src/feide.ts` (`isAllowedCode`, `isMultiCampusCode`)
