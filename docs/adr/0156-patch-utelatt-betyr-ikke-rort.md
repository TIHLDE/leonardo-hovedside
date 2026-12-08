# 0156. Ved oppdatering betyr et utelatt felt «ikke rør». Nye felt i API-et er valgfrie

Status: godtatt

Ved oppdatering av et arrangement endres ikke felt som ikke er med i kallet. `null` nullstiller feltet. Før ble en pris som manglet gjort om til `null`. Da ble et betalt arrangement gratis uten varsel for alle som meldte seg på etterpå. Den gamle frontenden sendte alltid hele skjemaet og slapp unna, men et skript mot API-et gjorde det ikke. Samme regel gjelder `priorityUserIds` (mangler feltet, fjernes ikke de navngitte), `capacity` (`null` fjerner taket) og instituttsperren. Instituttsperren har tre tilstander: mangler, `null` som fjerner sperren, eller en slug.

Felt som kom etter at API-et var tatt i bruk (`priorityUserIds`, `openToAlumni`), er valgfrie også ved opprettelse. Eldre klienter skal fortsatt kunne lage arrangementer.

Kode: `apps/api/src/routes/event/update.ts` (`nextPriceMinor`, `nextCapacity`, `restrictedToInstituteId`), `apps/api/src/routes/event/schema.ts`
