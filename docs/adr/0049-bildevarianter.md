# 0049. Bildevarianter har faste bredder og lagres uten asset-rad

Status: godtatt

`GET /api/assets/:key?w=` godtar bare bredder fra en fast liste (160–1920). Hver ny bredde betyr en ny omkoding og et nytt objekt, og et fritt tall ville latt hvem som helst fylle bøtta og binde opp CPU-en. Variantene lages ved første forespørsel og lagres under `derivatives/w<bredde>/<key>.webp`. De er en cache og har ingen `asset`-rad, så oppryddingsjobben ser dem ikke, og den åpne ruten kan ikke hente dem direkte. Varianter får lavere kvalitet (72), fordi nedskalering skjuler artefakter. Et bilde blir aldri skalert opp.

Fellen: `deleteAsset` må slette alle variantene selv. Bøtta (Ceph/RGW) har en grense på _antall objekter_, ikke bare på størrelse, og det var den grensen som ble nådd.

Kode: `apps/api/src/lib/asset/image.ts` (`IMAGE_VARIANT_WIDTHS`, `imageVariantKey`, `resizeImage`), `apps/api/src/lib/asset/index.ts` (`deleteAsset`), `apps/api/src/lib/storage/index.ts` (`getObject`, `putObject`, `deleteObject`), `apps/api/src/routes/asset/download.ts`
