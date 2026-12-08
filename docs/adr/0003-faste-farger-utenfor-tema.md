# 0003. Signatur, QR-kode og Vipps-knapp følger ikke temaet

Status: godtatt

Regelen er tema-tokens overalt, men tre elementer har faste farger med vilje. Signaturen tegnes nesten svart på hvitt i begge temaer, fordi PNG-en stemples på en hvit PDF-side. QR-koden har egen hvit plate, fordi skannere trenger lyse moduler; den tegnes alltid i 1024 px så eksporten kan skrives ut. `VippsButton` bruker Vipps sine offisielle farger og ordmerke og kan ikke temes; bruk vanlig `Button` for alt som skal følge temaet.

Kode: `packages/ui/src/components/ui/signature-pad.tsx` (SignaturePad), `qr-code.tsx` (QRCode), `vipps-button.tsx` (VippsButton)
