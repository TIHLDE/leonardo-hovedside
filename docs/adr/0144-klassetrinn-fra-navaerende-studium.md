# 0144. Klassetrinnet regnes ut fra studiet medlemmet går på nå, og taket er lengden på studieprogrammet

Status: godtatt

Et medlem som tok en bachelor fra 2023 og startet på master i 2026 går fjerde året, men første året på masteren. Derfor regnes klassetrinnet ut fra *nåværende* studieprogram. Programmet velges med samme rangering som `deriveStudyFromGroups`, så studiet som vises og studiet som avgjør klassetrinnet aldri blir to forskjellige. Startåret på selve programmet vinner over kullgruppen. For en master viser kullgruppen nesten alltid året bacheloren startet. Mangler det startåret, regner vi ut begge mulighetene og beholder den som havner på 4. eller 5. klasse.

Taket er lengden på studieprogrammet, ikke et fast tall på fem. Med fem som tak telte 398 ferdige bachelorstudenter fortsatt som 4.- og 5.-klassinger, mens frontend kalte dem alumni. Utenfor programmets lengde blir klassetrinnet null, og da treffer medlemmet ingen klassetrinn-pool.

`isAlumni` er bare sann når vi har bevis: kjent program, kjent startår, og at selv den tidligste mulige tolkningen er forbi programmets lengde. «Kan ikke plasseres» er ikke det samme som «ferdig». Nye medlemmer uten studieprogram (de studerer noe annet ved NTNU) skal ikke kalles alumni.

`findSupersededStudySlugs` krever bevis fra begge sider før et studium regnes som avsluttet. En enkelt `false` kan bety permisjon, utveksling eller manglende semesterregistrering. I prod hadde 1346 av 1960 medlemskap i studiegrupper ingen programrad bak seg.

Kode: `apps/api/src/lib/event/priority.ts` (`computeUserClassYear`, `computeClassStanding`, `ClassStanding`, `outranksForStudy`, `findSupersededStudySlugs`), `apps/api/src/routes/event/registration/list.ts` (serveren sender klassetrinnet, klienten regner det ikke ut)

TIHLDE-spesifikt: vurder å fjerne (tallene og fallbacken til kullgrupper fra Lepton gjelder TIHLDE-data. Prinsippet om at det nåværende programmet og programmets egen lengde avgjør, gjelder fortsatt).
