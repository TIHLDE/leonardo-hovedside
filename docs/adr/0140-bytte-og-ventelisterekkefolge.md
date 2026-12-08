# 0140. Ventelista: prioriterte først, så førstemann til mølla. En plass som frigjøres går til den som står øverst

Status: godtatt

Ventelista sorteres med prioriterte først og deretter etter `createdAt`. Svaret lagres i `waitlistPosition`, og det er den kolonnen medlemmet og `promoteFromWaitlist` leser. De regner ikke ut reglene på nytt.

Melder en prioritert seg på et fullt arrangement, bytter vi ut den *sist påmeldte* uten prioritet. Personer som er navngitt på arrangementet byttes aldri ut. Plassen som blir ledig går til den som står **øverst på ventelista**, ikke til den som utløste byttet. Før tok den nyankomne plassen selv. På en bedpres fikk derfor noen som meldte seg på tre dager for sent plassen foran 68 prioriterte som hadde ventet siden påmeldingen åpnet.

Endrer en arrangør prioriteringen (pooler, navngitte personer eller prikkeregler), regnes ventelista ut på nytt med en gang. Det er nettopp det feltet er til for: Arrangementet er fullt, noen er lovet plass og legges til etterpå. Endres bare tittelen, regnes den ikke ut på nytt.

Kode: `apps/api/src/lib/event/priority.ts` (`findSwapTarget`, `calculateWaitlistPositions`), `apps/api/src/lib/event/resolve-registration.ts` (`rightfulHeir`), `apps/api/src/routes/event/update.ts` (`priorityChanged`)
