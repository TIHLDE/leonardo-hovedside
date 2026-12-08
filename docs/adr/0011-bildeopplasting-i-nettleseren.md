# 0011. Bilder konverteres og krympes i nettleseren før opplasting

Status: godtatt

iPhone-bilder er HEIC, som Chrome og Firefox ikke kan dekode, og API-et tar bare JPEG, PNG, GIF og WebP. Et 12 MB mobilbilde på dårlig nett er også en treg og skjør opplasting. Derfor konverteres HEIC til JPEG og bildet krympes (maks 2560 px, maks 4 MB) i nettleseren før det sendes. API-et koder om alle bilder uansett; klientsteget er for selve opplastingen, ikke for kvaliteten på lagrede filer.

## Regler

- HEIC kjennes igjen på filendelsen også: filer via AirDrop eller chat har ofte tom `type`. `accept` må liste `.heic,.heif`, fordi `image/*` ikke dekker dem overalt.
- HEIC-dekoderen (wasm, et par MB) lastes bare når noen faktisk velger et HEIC-bilde.
- GIF krympes ikke (canvas flater ut animasjonen). Feiler krympingen, eller blir fila større, sendes originalen. Feiler HEIC-konverteringen, vises en lesbar feil.
- Resultatet pakkes i en ekte `File`, ikke en `Blob` med navn: skjemaer som sjekker `instanceof File` avviser ellers verdien, og opplastingen heter «blob».

Kode: `packages/ui/src/lib/heic.ts` (isHeicFile, convertHeicToJpeg), `packages/ui/src/lib/image-compression.ts` (compressImageFile, toFile, CLIENT_MAX_DIMENSION), `packages/ui/src/components/ui/image-dropzone.tsx` (IMAGE_ACCEPT), `avatar-picker.tsx`, `avatar-cropper.tsx`
