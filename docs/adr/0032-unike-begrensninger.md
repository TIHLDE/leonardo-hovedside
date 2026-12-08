# 0032. Duplikater stoppes av databasen, ikke bare av koden

Status: godtatt

Flere leseveier bruker `findFirst` og ville stille svart fra en tilfeldig kopi hvis det fantes duplikater. Derfor stoppes slike tilstander med unike begrensninger:

- `form_group_form (form_id, group_slug)`: én import lagde tre kopier av alle radene, og `is_open_for_submissions` ble lest fra feil kopi.
- `notification_device.token` er unikt alene, ikke per bruker. En telefon som skifter eier, får samme Expo-token tilbake. Uten global unikhet ville den gamle eieren fortsatt fått varslene. En ny registrering flytter raden.
- `gallery_album.slug` er unik og endres ikke etter at den er satt, fordi den er URL-nøkkelen (`/galleri/$slug`).
- `feedback_vote`: én rad per bruker per tilbakemelding, med en retning (opp/ned). Det gjør det umulig å stemme både opp og ned.

Kode: `packages/db/src/schema/form.ts` (`unique_group_form`), `packages/db/src/schema/notification.ts` (`notificationDevice`), `packages/db/src/schema/gallery.ts` (`galleryAlbum`), `packages/db/src/schema/feedback.ts` (`feedbackVoteValueVariants`)
