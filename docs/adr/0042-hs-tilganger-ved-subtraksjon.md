# 0042. Hovedstyret får alle tilganger minus en utelatt-liste

Status: godtatt

TIHLDE-spesifikt: vurder å fjerne

HS sitt tilgangssett bygges ved å _trekke fra_ i hele permission-registeret. Alt som legges til i registeret, havner derfor hos HS automatisk. Domener som skal være smalere (`roles:`, `oauth-clients:`, utlegg, idrettsstøtte, refusjon, og alle søknadstyper samlet), må stå i `HS_EXCLUDED_PREFIXES`. Makten som trengs der, ligger på globale verv (AU, Finansminister, Sosialminister, Teknologiminister → root). Den følger vervet ved overlevering, uten at noen trenger å flytte roller for hånd.

Kode: `apps/api/src/db/seed/org.ts` (`HS_EXCLUDED_PREFIXES`, `groupMemberGlobalPermissions`, `syncHsPositions`)

## Konsekvenser

Leonardo må bestemme om styret skal ha samme modell. Hvis ja: hver ny permission må vurderes opp mot utelatt-listen.
