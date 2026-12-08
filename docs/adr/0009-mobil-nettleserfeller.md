# 0009. Mobil- og nettleserfeller i UI-komponentene

Status: godtatt

- Bunnlinja kan bli hengende midt på skjermen i iOS Safari etter retur fra Vipps (bfcache). `useRepinOnViewportChange` tvinger fram ny layout (skjul, les `offsetHeight`, vis) på `pageshow` med `persisted` og når siden blir synlig igjen. Ikke på hver `visualViewport`-hendelse: de fyrer tett mens adresselinja skjules, og blir for dyre.
- Bunnlinja har ingen `backdrop-filter`: et fast element med blur får eget komposittlag i WebKit, og det er de lagene som blir hengende. Bakgrunnen er tett i stedet.
- `ScrollFade` må ha `overflow-y-hidden` i tillegg til `overflow-x-auto`; ellers blir den andre aksen `auto` og innholdet rubberbander på iOS.
- `AvatarCropper` binder `wheel` direkte, ikke via React: React sin passive lytter gjør `preventDefault()` virkningsløs, så dialogen scrollet mens man zoomet. Beskjæringen kodes bare når brukeren bekrefter, ikke per pekerbevegelse.

Kode: `packages/ui/src/components/ui/bottom-bar.tsx` (useRepinOnViewportChange), `scroll-fade.tsx` (ScrollFade), `avatar-cropper.tsx` (AvatarCropper)
