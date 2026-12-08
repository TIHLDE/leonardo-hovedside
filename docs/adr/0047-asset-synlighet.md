# 0047. Private filer: raden som peker på filen bestemmer hvem som kan lese den

Status: godtatt

`asset.visibility` er `public` som standard. `private` betyr at den åpne ruten `GET /api/assets/:key` ikke serverer filen til noen som ikke er logget inn. Alle kan velge `private` ved opplasting, fordi valget bare fjerner en måte å lese filen på og aldri gir tilgang. `claimPrivateAssetUrls` gjør filen privat når en rad tar den i bruk, så det er raden og ikke klienten som bestemmer.

Hvem som kan lese en privat fil, avgjøres av *hvilken rad som peker på den*. Galleribilder, albumforsider og profilbilder kan leses av alle som er logget inn. Vedlegg, bøtebilder og lignende serveres bare av en egen rute som sjekker tilgangen til hver enkelt. Vi valgte bort en tredje enum-verdi. Grunnen var at Drizzle-snapshotet hadde DROP TABLE-er som ikke var tatt med, og de ville blitt med i neste migrering. Etter re-baselinen kan grunnen være borte, så den bør sjekkes på nytt. Bare positive svar caches, fordi hvilken rad en nøkkel hører til, aldri endres.

Ruten svarer 404, ikke 403, så den ikke avslører hvilke nøkler som finnes. Metadata-ruten bruker samme regel. Private svar får `Cache-Control: private`, ellers kunne nginx eller en CDN sendt bildet videre til noen som ikke er logget inn. Svarene er `immutable` i ett år, fordi nøklene inneholder en UUID og bytene aldri endres.

Kode: `packages/db/src/schema/asset.ts` (`assetVisibility`), `apps/api/src/lib/asset/member-readable.ts` (`isMemberReadableAsset`), `apps/api/src/routes/asset/download.ts` (`imageResponse`), `apps/api/src/routes/asset/get.ts`, `apps/api/src/routes/asset/upload.ts`, `apps/api/src/lib/asset/index.ts` (`claimPrivateAssetUrls`)
