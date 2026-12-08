# 0166. TheSign bruker bladarkivet (`toddel`) i API-et

Status: godtatt

TheSign er Leonardos blad. API-et hadde allerede tabell, opplasting og offentlig liste for et blad (`/api/toddel`), så `/thesign` henter utgavene derfra i stedet for å få sin egen tabell. En utgave har tittel, dato, PDF og en forside som kan mangle.

Navnet `toddel` blir stående i API-et og databasen. Å døpe det om gir en migrasjon og nye SDK-typer uten at noe virker annerledes for medlemmene. Tittelen skrives fritt, så Redda kan bruke «2026 Høst utg. 4» som på den gamle siden.

Kode: `apps/web/src/routes/thesign.tsx`, `apps/api/src/routes/toddel`
