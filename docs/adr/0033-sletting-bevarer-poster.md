# 0033. Sletting av en bruker eller et arrangement skal ikke slette poster som må bevares

Status: godtatt

Fremmednøkler som peker på noe som kan slettes, bruker `set null` når raden de står i, er en post som skal bevares: søknader (økonomiske poster, med kontaktinfo kopiert inn på raden), tilbakemeldinger, assets, hvem som ga en tilgang, albumets arrangement (å slette et arrangement skal aldri ta med seg bildene) og bøtens paragraf (lovverket kan skrives om etter at en bot er gitt). Bilder i et album kaskaderer derimot, fordi det å slette albumet skal ta med seg bildene. `set null` på bildene ga før rader som ingen ryddet opp. Merk at en kaskade ikke kjører gjennom asset-frigjøringen, så filene blir liggende igjen (se `orphaned-assets-report.ts`).

Kode: `packages/db/src/schema/application.ts` (`submittedById`, `contactName`), `packages/db/src/schema/feedback.ts` (`authorId`), `packages/db/src/schema/gallery.ts` (`eventId`, `galleryPicture`), `packages/db/src/schema/org.ts` (`fine.lawId`)
