# 0042. Styret får alle tilganger minus en utelatt-liste

Status: godtatt

Styrets tilgangssett bygges ved å _trekke fra_ i hele tilgangsregisteret. Alt som legges til i registeret, havner derfor hos styret automatisk. Domener som skal være smalere (`roles:`, `api-keys:`, `oauth-clients:`, utlegg, idrettsstøtte, refusjon og alle søknadstyper samlet), må stå i `BOARD_EXCLUDED_PREFIXES` eller `BOARD_EXCLUDED`. Makten som trengs der, ligger på verv i styret. Den følger vervet ved overlevering, uten at noen trenger å flytte roller for hånd.

Kode: `apps/api/src/db/seed/org.ts` (`BOARD_EXCLUDED_PREFIXES`, `BOARD_EXCLUDED`, `groupMemberGlobalPermissions`, `syncBoardPositions`)

## Konsekvenser

Hver ny tilgang må vurderes opp mot utelatt-lista. Styret må bekrefte at tilgangene per verv stemmer.
