# 0078. Brukere som venter på godkjenning stoppes i `requireAuth`, ikke i hver rute

Status: godtatt

«Innlogget» betyr ikke lenger «medlem». I stedet for å lære hver rute forskjellen, avviser `requireAuth` brukere med `pending` (403). Ruter som tjener personen selv (innstillinger, passord, onboarding, Feide-kobling, egen profil) bruker `requireAuthAllowPending`. Offentlige sider bruker `captureAuth`, som ikke sjekker. `isMemberAudience` styrer bare _synlighet_ av medlemsinnhold; hva man kan _gjøre_ styres av tillatelser, og en pending-konto har ingen rolle som gir dem.

Kode: `apps/api/src/middleware/auth.ts` (assertApproved, requireAuth, requireAuthAllowPending, captureAuth), `apps/api/src/lib/auth.ts` (isMemberAudience), `apps/api/src/routes/user/get.ts`

## Konsekvenser

`requireAuthOrApiKey` kaller ikke `assertApproved`, og `userFromClaims` setter `approvalStatus: null` for JWT uten sesjons-id. Sjekk om det er tilsiktet før nye ruter tas i bruk bak disse.
