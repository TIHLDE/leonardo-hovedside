# 0029. Tidspunkt lagres som `timestamp without time zone`, og vi passer på hvilken klokke som stempler

Status: godtatt

Kolonnene er `timestamp` uten tidssone. Hendelser lagres som klokkeslett i Oslo. Det fører med seg tre regler:

- Et par av tidspunkter som skal sammenlignes, må stemples av samme klokke. En `now()`-standardverdi følger databasens tidssone, mens en verdi sendt fra Node skrives som UTC av driveren. `group_membership_history.ended_at` har derfor `defaultNow()` i stedet for å settes fra API-et. Ellers kan en periode se ut til å slutte før den begynte på en database som ikke går i UTC.
- Datoer som skal vises eller brukes i URL-er, regnes ut i `Europe/Oslo`, aldri med `toISOString()`. Et arrangement som starter ved midnatt, har ellers UTC-datoen dagen før. Det skal heller ikke være avhengig av serverens klokke.
- Rene datoer uten klokkeslett lagres som tekst (`application_expense.expense_date`, «YYYY-MM-DD»). Da forsvinner hele klassen av tidssonefeil. `toLocaleString` er blokkert i hele repoet, fordi den formaterer datoer i prosessens tidssone.

Kode: `packages/db/src/schema/org.ts` (`groupMembershipHistory.endedAt`), `packages/core/src/slug.ts` (`eventDate`), `packages/db/src/schema/application.ts` (`expenseDate`), `apps/api/src/scripts/orphaned-assets-report.ts` (`formatCount`)
