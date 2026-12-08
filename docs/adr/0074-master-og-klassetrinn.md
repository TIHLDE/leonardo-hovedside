# 0074. Master har ingen kullgruppe, og serveren regner ut klassetrinnet for alle flater

Status: godtatt

En kullgruppe heter bare årstallet og sier ikke hvilket studium som startet da. Den bærer året medlemmet startet på bacheloren. Legges en masterstudent i den, havner de i prioritetspuljer ment for bachelorkullet. Master lagrer derfor startåret bare på programraden, og kullgruppen fra bacheloren står urørt. Master identifiseres på slug, aldri på navn.

Masterens første år er 4. klasse (`MASTER_CLASS_OFFSET = 3`), og det kan bare regnes ut når man vet om året hører til masteren eller bacheloren foran den, noe klienten ikke ser. Da frontend regnet det selv, ble alle masterstudentene vist tre klassetrinn for lavt, og svarlista på skjemaer skrev «kull 2026» om den profilen kalte 4. klasse.

Vi bestemte at én funksjon (`computeUserClassYear`) eier omregningen, og at profil, brukerliste, skjemasvar og CSV-eksport alle får `class_year` og `is_alumni` fra serveren. `is_alumni` er et eget felt fordi `class_year = null` også gjelder medlemmer vi ikke kan plassere (for eksempel nye kontoer uten studiegruppe).

Kode: `packages/auth/src/academic-year.ts` (MASTER_STUDY_SLUGS, MASTER_CLASS_OFFSET, programmeLength), `packages/auth/src/feide.ts` (syncDerivedStudyGroups, deriveStartYear), `apps/api/src/routes/user/get.ts`, `apps/api/src/routes/user/list.ts`, `apps/api/src/routes/user/study-year/update.ts`, `apps/api/src/routes/form/schema.ts` (submissionUserSchema), `apps/api/src/routes/form/submission/download.ts`, `list.ts`, `get.ts`, `mine.ts`, `apps/api/src/routes/groups/members/list.ts`

TIHLDE-spesifikt: vurder å fjerne. Modellen antar 3-årig bachelor som standard og én 5-årig master som bygger på den. Hvis Leonardos program er et integrert 5-årig studium, er `programmeLength` (standard 3) feil for dem og må endres før alumni-reglene kan stoles på.
