# 0040. Spor etter Lepton-importen i skjemaet

Status: godtatt

TIHLDE-spesifikt: vurder å fjerne

Flere kolonner og regler finnes bare fordi TIHLDEs data ble importert fra Lepton. Leonardo har ingen Lepton-data, så hvert punkt bør vurderes:

- `group.type` er `varchar` og ikke enumen `org_group_type`, og den har verdier med store bokstaver fra Lepton (også `SPORTSTEAM`, som ikke står i enumen). Sammenlign uten å skille store og små bokstaver, og ikke anta at verdien står i enumen. Leonardo kan vurdere å gjøre kolonnen til ekte enum.
- `group.logoUrl` og `group.imageUrl`: Lepton sitt `image_url` var logoer og ble flyttet til `logo_url` (migrering 0039). `image_url` er nå gruppebildet.
- `gallery_picture.source_url` lar bildeimporten kjøres på nytt uten duplikater.
- `toddel_issue.edition` er Leptons egen løpende teller, ikke nummeret på forsiden. Den er unik, så arkivet kan importeres på nytt.
- `allergy.curated = false` på katalograder fra importen. `auth_user.image` har profilbilder fra Feide _og_ fra importen, mens bilder brukeren laster opp selv, ligger i `user_settings.image_url`.
- `feide_active` og `confirmed_campus` er null for alle importerte rader til neste innlogging.
- Gamle bøter mangler paragraf (`fine.law_id` kan være null), og `group_law.paragraph` følger Leptons `decimal(4,2)`.

Kode: `packages/db/src/schema/org.ts` (`groupType`, `group.logoUrl`, `group.imageUrl`, `group.subtype`, `fine.lawId`, `groupLaw.paragraph`), `packages/db/src/schema/gallery.ts` (`sourceUrl`), `packages/db/src/schema/toddel.ts` (`edition`), `packages/db/src/schema/user.ts` (`allergy.curated`), `apps/api/src/lib/asset/member-readable.ts`
