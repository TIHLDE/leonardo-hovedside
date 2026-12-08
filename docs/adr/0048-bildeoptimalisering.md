# 0048. Bilder kodes om til WebP på serveren, og sharp lastes først når det trengs

Status: godtatt

Opplastingsruten er det eneste steget alle opplastinger går gjennom, også de fra API-nøkler og skript. Derfor kodes bildene om der, selv om klientene også komprimerer: WebP med kvalitet 80, lengste side maks 2560 og uten metadata. EXIF-rotasjonen bakes inn med `.rotate()` _før_ metadata fjernes, ellers kommer portrettbilder fra mobil ut liggende. GIF er ikke med, fordi en enkel omkoding ville mistet animasjonen. Blir resultatet ikke mindre, eller kan bildet ikke leses, lagres originalen.

sharp lastes `lazy`. Den har en binærfil per plattform, og en feil ved import drepte en gang hele API-et ved oppstart, ikke bare opplastingen. I tillegg må `bun build` ha `--external sharp`. Ellers bakes sharp inn i bundelen og finner ikke `@img/sharp-*`. Da feiler optimaliseringen stille på hver opplasting, og bilder lagres uten optimalisering. Det skjedde i produksjon i flere uker.

Kode: `apps/api/src/lib/asset/image.ts` (`loadSharp`, `optimizeImage`, `IMAGE_MAX_DIMENSION`, `IMAGE_WEBP_QUALITY`, `OPTIMIZABLE_MIME_TYPES`), `apps/api/package.json` (`build`), `apps/api/src/routes/asset/upload.ts`
