# 0024. Feller i API-testene

Status: godtatt

- **Bakgrunnsjobber kjører ikke.** Workeren startes av `startBackgroundJobs`, som testene ikke kaller. Test at ruten legger jobben i køen, og kjør resolveren eller timer-handleren selv der utfallet er poenget.
- **Kjør produksjonsfunksjonen, ikke en kopi.** Feide-testene kalte en håndskrevet kopi av innloggingsflyten, som fortsatte å passere etter at produksjonen endret seg. Bare nettverk og sesjon strippes.
- **`vi.mock` med fabrikk erstatter hele modulen.** Alle eksporter appen importerer fra `~/lib/vipps` må være med.
- **Eksterne tjenester stubbes på `fetch`** (Dataporten, Cloudflare Turnstile). Turnstile er av i den delte konteksten; testene for den bygger egen auth-instans med nøkkel.
- **Faste datoer for studieår-logikk.** Mye avhenger av hvilken side av august eller semesterregistreringen en dato ligger; med veggklokka snur testene hver høst. Gjør `now` injiserbar.
- **Offentlige skjemaer** trenger ulik klient-IP per test, ellers slår den delte rate-limit-bøtta inn.
- **`createTestGroup` lager slug fra `Date.now()`.** To grupper i samme millisekund kolliderer; gi eksplisitt slug.
- **`env` er en Proxy uten `ownKeys`** og kan ikke spres; legg et lag over i stedet.
- **`vi.waitFor` gir opp etter 1 s**, som er for kort på travle CI-maskiner når noe skjer etter svaret (bildesletting).
- **Ekte testfiler der biblioteket dekoder dem**: @react-pdf dekoder vedlegg, så en falsk PNG-header får PDF-en til å feile av feil grunn.
- **Byggvariabler leses ved modul-lasting** (`APP_VERSION`, `GIT_SHA`), så versjonstesten laster modulen på nytt med dem satt.

Kode: `apps/api/src/test/event/registration-immediate-resolve.test.ts`, `apps/api/src/test/feide/new-student.test.ts` (signInWithFeide), `apps/api/src/test/event/payment-*.test.ts`, `apps/api/src/test/turnstile.test.ts`, `apps/api/src/test/feide/account-link-sync.test.ts` (stubDataporten), `apps/api/src/test/application/company-contact.test.ts` (publicClient), `apps/api/src/test/config/integration/util/create-test-group.ts`, `apps/api/src/test/groups/fine-images.test.ts` (CLEANUP_TIMEOUT), `apps/api/src/test/meta/version.test.ts`
