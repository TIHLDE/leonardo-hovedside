# 0176. Nettsiden kjører på King som en Nitro-server i et eget Docker-image

Status: godtatt

Nettsiden skal kjøre på King, og ikke lenger på Vercel. `vite build` alene lager ingen server som kan startes, så vi bruker Nitro, som [ADR-0164](0164-nettsiden-i-apps-web.md) utsatte til deploy-oppsettet. Nettsiden får et eget image, `leonardo-hovedside-web`, ved siden av API-imaget. Da kan de startes på nytt og rulles tilbake hver for seg, og nettsiden trenger verken databasen eller hemmelighetene til API-et. Begge bygges fra samme release-tag ([ADR-0020](0020-release-med-tag.md)).

## Konsekvenser

- Nettsiden oppdateres når en release tagges, ikke ved hver merge til `main`.
- King får ett varsel når begge imagene er bygget, og `deploy.sh` må oppdatere begge containerne. Deploy-mottakeren velger skript ut fra repo-navnet og avviser et nytt varsel mens skriptet kjører, så to varsler ville kollidert.
- Nettsiden og API-et deler domenet `leonardo.tihlde.org`: nginx sender `/api` til API-et og resten til nettsiden. Med samme vert trengs ikke CORS, og sesjonscookien blir ikke satt på hele `tihlde.org` ([ADR-0085](0085-sesjonscookie-paa-foreldredomene.md)).
- `VITE_API_URL` bakes inn når imaget bygges, og står i `Dockerfile.web` og i `env` for `build` i `turbo.json`, ellers slipper ikke Turbo den gjennom. Å sette den på containeren har ingen virkning, så et nytt domene krever et nytt image.
- Nitro er låst til en eksakt betaversjon. Test Docker-imaget når den oppgraderes.

Kode: `apps/web/vite.config.ts`, `infra/docker/Dockerfile.web`, `.github/workflows/deploy.yml` (`build_web`, `deploy`), `turbo.json`
