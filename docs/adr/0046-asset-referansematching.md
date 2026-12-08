# 0046. Å finne referanser: løs `LIKE` når vi sletter, eksakt treff når vi rapporterer

Status: godtatt

Nøkler inneholder `_`, som `LIKE` leser som jokertegn. `findAssetReferences` (brukes før sletting) matcher med `LIKE` på rå nøkkel og på URL-er som slutter på `/api/assets/<key>`, så den tåler at domenenavnet byttes. Fordi treffet er løst, kan den bare holde liv i en fil som ellers ville blitt slettet. Den kan aldri slette en fil som er i bruk. `collectReferencedAssetKeys` (rapporter) leser hver kolonne én gang og matcher eksakt. Det den kaller ubrukt, er derfor også ubrukt for den løse varianten. Det er dette som gjør det trygt å lese en rapport fra den ene og slette med den andre. `isMemberReadableAsset` sammenligner på suffiks med `right()` i stedet for `LIKE`, fordi et falskt treff der ville gitt _for mye_ tilgang.

Kode: `apps/api/src/lib/asset/references.ts` (`findAssetReferences`, `collectReferencedAssetKeys`), `apps/api/src/lib/asset/member-readable.ts` (`pointsAtKey`)
