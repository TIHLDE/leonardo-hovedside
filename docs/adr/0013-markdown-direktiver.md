# 0013. Egne innholdsblokker er remark-direktiver med Zod-skjema

Status: godtatt

Utvidelser i markdown (callout, video, galleri osv.) skrives som remark-direktiver (`:::navn{attr}`) og registreres i et register med Zod-skjema, `Render` og `Edit`. Skjemaet gir standardverdier i editoren og validerer attributter ved visning. Ugyldige attributter gir `null` i visningen, ikke en krasj. Alternativet var MDX eller egne HTML-tagger, som ikke er trygge å lagre fra brukere.

## Feller

- Vanlig tekst utløser tekstdirektiver ved et uhell: «kl 16:15» blir et direktiv som heter «15». Ukjente _inline_-direktiver gjøres derfor tilbake til tekst. Uten dette forsvinner «:15», og en `<div>` havner inni `<p>` (hydreringsfeil). Ukjente blokkdirektiver vises ikke.
- Attributtene JSON-kodes i én hProperty så de overlever mdast → hast, og valideres på nytt i komponent-mappet.
- Registrerte direktiver får `hName` `leonardo-${name}`. Prefikset er bare et navn, men må være likt i plugin og komponent-map.

Kode: `packages/ui/src/components/complex/markdown/internal/remark-directive-hast.ts` (buildRemarkDirectivePlugin), `internal/components-map.ts` (buildComponentsMap), `internal/zod-to-attrs.ts`, `internal/parse-attrs.ts`, `directive.ts`
