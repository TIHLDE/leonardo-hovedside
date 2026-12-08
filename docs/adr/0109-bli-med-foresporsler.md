# 0109. Bli-med-forespørsler gjelder bare åpne interessegrupper og slettes før medlemskapet opprettes

Status: godtatt

Bare interessegrupper som ikke er arkivert tar imot forespørsler. Det sjekkes også ved godkjenning, fordi forespørselen kan være fra før gruppa ble arkivert eller fikk ny type. Forespørselen slettes før medlemskapet opprettes, i samme transaksjon, så en godkjenning som kolliderer med en tilbaketrekking ikke legger til noen som ikke lenger ber om det. Ble man lagt til mens forespørselen ble opprettet, rydder selvbetjeningsruta bort forespørselen, siden `addUserToGroup` ikke gjør det.

Kode: `apps/api/src/lib/group/index.ts` (acceptsJoinRequests), `apps/api/src/routes/groups/members/join-requests.ts`, `apps/api/src/routes/groups/members/self.ts`
