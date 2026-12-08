# 0064. Feide-synken får aldri felle innloggingen, og prøves igjen ved hver ny sesjon

Status: godtatt

Synken av studieprogram, grupper og grunnrolle kjører i Better Auths `after`-hook på Feide-callbacken. Da er sesjonscookien allerede satt, så en feil der ville gitt en innlogget bruker 500 i stedet for nettsiden. Feil logges og svelges. Prisen er at medlemmet kan bli stående uten grunnrolle; derfor sjekker `session.create.after` ved hver ny sesjon om brukeren mangler `member`/`alumni` og har Feide-konto, og kjører synken på nytt i så fall. Sjekken er ett indeksert oppslag for de fleste.

Kode: `packages/auth/src/index.ts` (`hooks.after`, `databaseHooks.session.create.after`), `packages/auth/src/feide.ts` (syncFeideHook, recoverMissingBaselineRole)

## Konsekvenser

- Callback uten ny sesjon (utløpt state, avslått samtykke) skal returnere stille. Å kaste her erstattet Better Auths egen feilredirect med en tom 500.
- En selvregistrert konto uten Feide og uten rolle er ikke ødelagt – den venter på godkjenning – og skal ikke trigge noe.
