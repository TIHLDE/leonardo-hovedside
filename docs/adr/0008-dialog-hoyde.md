# 0008. Dialoger har makshøyde, og bare DialogBody scroller

Status: godtatt

Uten makshøyde vokser en `fixed` dialog ut over begge skjermkanter når innholdet er høyt, og tittel, lukkeknapp og knapper kan ikke nås. `DialogContent` og `AlertDialogContent` har derfor `max-h-[calc(100dvh-2rem)]`, egen scrolling og `overscroll-contain`, og er `flex-col` (ikke grid). Med en `DialogBody` står header og footer fast og bare innholdet scroller.

## Feller

- `min-h-0` på `DialogBody` er påkrevd, ellers krymper ikke flex-elementet og scrollingen havner på popupen igjen.
- `relative` på `DialogBody` er påkrevd: uten den er popupen containing block for absolutt posisjonerte barn (f.eks. overlegget i `ImageDropzone`), og de slipper ut av klippingen (målt: 1251 px scrollhøyde uten, 780 px med).
- Tittelen bruker `wrap-anywhere` så et langt ord ikke gjør dialogen bredere enn skjermen.

Kode: `packages/ui/src/components/ui/dialog.tsx` (DialogContent, DialogBody), `packages/ui/src/components/ui/alert-dialog.tsx` (AlertDialogBody)
