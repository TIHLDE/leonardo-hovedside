# Designsystem for Leonardo

Nettsiden skal se ut som Leonardo: kremhvit flate, skarpe kanter, sterke merkefarger og store, skrå overskrifter. Alt visuelt kommer fra Leonardos Figma-fil. Sider som ikke finnes i Figma, bygger vi med de samme delene, så de kan byttes ut senere.

## Hovedregel: bruk det som finnes

1. Finnes det en komponent i `packages/ui/src/components/ui`, bruk den.
2. Passer den nesten, utvid den med en variant eller prop, og skriv det inn her.
3. Bare når ingenting passer: lag en ny, «dum» komponent i `packages/ui` (data og funksjoner inn som props, ingen henting av data).
4. Sider i `apps/web` setter sammen komponenter. De har ikke egne farger, størrelser eller hjemmelagde knapper, felt og meldinger.

Oppdater dette dokumentet i samme PR som endrer systemet.

## Kilde

Figma-fila har to sider:

- **Logo og farger:** paletten og logoen i fire farger.
- **Nettside førsteutkast:** forside, arrangementer, nyheter, Overhørt, header og hamburgermeny.

Fra Figma tar vi farger, font, overskriftsstil, header, skarpe hjørner og pilleknapper. Mobilversjonen er ikke tegnet, så den lager vi selv med de samme tokenene.

## Farger

Paletten ligger i `@theme` i `packages/ui/src/styles.css`, så klasser som `bg-leo-pink-500` finnes. I komponenter og sider bruker du rollene i tabellen under. Rå merkefarger bruker du bare til flater og store overskrifter.

| Rolle                           | Verdi            | Brukes til                          |
| ------------------------------- | ---------------- | ----------------------------------- |
| `background`, `card`, `popover` | `paper` #fefbf5  | Sidebakgrunn og kort                |
| `foreground`                    | `ink` #070f11    | Vanlig tekst                        |
| `primary`                       | blå 600 #007994  | Knapper, header, aktive valg        |
| `link`                          | blå 700 #005e73  | Lenker i tekst                      |
| `highlight`                     | rosa 600 #c20f69 | Rosa tekst, for eksempel «Send inn» |
| `muted-foreground`              | #5b6466          | Dato, hjelpetekst                   |
| `border` / `border-subtle`      | `ink` 15 % / 8 % | Skiller og felt                     |
| `card-border`                   | `ink`            | Kantlinje rundt kort, som i Figma   |
| `accent`                        | blå 300 svakt    | Hover i menyer og lister            |
| `destructive`, `warning`        | rød, gul         | Feil og advarsler                   |

Merkefargene:

| Farge   | Lys (300) | Original (500) | Mørk                                  |
| ------- | --------- | -------------- | ------------------------------------- |
| Blå     | #68dbf5   | #0a95b4        | 600 #007994, 700 #005e73, 800 #004555 |
| Rosa    | #ffa4cc   | #e33582        | 600 #c20f69, 900 #4f0025 (skygge)     |
| Oransje | #ff9344   | #ff6b00        | 700 #e25100                           |
| Lilla   | #e1caff   | #8b51d6        | 700 #632aad                           |

Kontrastregel: tekst har minst 4,5:1 mot bakgrunnen, store overskrifter (24 px fet og større) minst 3:1. Oransje 500 gir bare 2,8:1 på `paper` og brukes aldri til tekst der. Se [ADR-0163](adr/0163-leonardos-tema.md) for tallene.

Det finnes ingen mørk modus.

## Tekst

Font: Helvetica (`font-sans`), med Arial som reserve. Overhørt-sitater bruker `font-mono` (Courier).

| Klasse                                      | Størrelse | Brukes til                                                    |
| ------------------------------------------- | --------- | ------------------------------------------------------------- |
| `text-display text-6xl`                     | 60 px     | Seksjonsoverskrifter på forsiden («ARRANGEMENTER», «NYHETER») |
| `text-3xl`                                  | 30 px     | Store ingresser, «Har du opplevd noe ugreit?»                 |
| `text-2xl font-bold`                        | 24 px     | Sidetittel på sider uten Figma                                |
| `text-lg font-bold`                         | 18 px     | Korttittel                                                    |
| `text-base`                                 | 16 px     | Brødtekst, felt på mobil                                      |
| `text-sm font-bold uppercase tracking-wide` | 14–15 px  | Menypunkter i header                                          |
| `text-xs`                                   | 12 px     | Dato og små etiketter                                         |

`text-display` er fet, skrå, med store bokstaver og 0,05em sperring. Skyggen settes med `display-shadow-<farge>`, for eksempel `display-shadow-leo-pink-900` på rosa overskrift.

Sperring: `tracking-nav` (0,03em) på menypunkter i header og `tracking-cta` (−0,07em) på den store «si fra!»-knappen. På mobil skaleres overskriftene ned til `text-4xl`.

## Avstand

Målene er fra Figma på 1440 px bredde.

| Hva                    | Mål                                       |
| ---------------------- | ----------------------------------------- |
| Header                 | 64 px høy, `primary` bakgrunn, logo 47 px |
| Menypunkter i header   | 100 px mellomrom                          |
| Sidemarg               | 72 px på desktop, 16 px på mobil          |
| Arrangementskort       | 436 × 617 px, 14 px mellom                |
| Pilleknapp («si fra!») | 60 px høy, skygge 8 px ned og til høyre   |
| Knapp og felt i skjema | 40 px (`h-10`)                            |

## Hjørner

`--radius` er 0. Kort, header, bilder og felt har skarpe hjørner.

| Klasse         | Brukes til                    |
| -------------- | ----------------------------- |
| (ingen)        | Kort, felt, bilder, header    |
| `rounded-pill` | Pilleknapper, som «si fra!»   |
| `rounded-full` | Avatarer og runde ikonknapper |

## Skygger

Figma bruker harde, forskjøvne skygger.

| Klasse              | Mål                           | Brukes til                                     |
| ------------------- | ----------------------------- | ---------------------------------------------- |
| `shadow-header`     | 0 1 px 4 px, 25 % svart       | Header                                         |
| `shadow-raised`     | 8 px 8 px 4 px, 25 % svart    | Pilleknapper som skal løfte seg, som «si fra!» |
| `shadow-panel`      | −16 px 16 px 4 px, 25 % svart | Menypanelet                                    |
| `shadow-card`       | 8 px 8 px 8 px, 53 % svart    | Arrangementskort                               |
| `shadow-card-soft`  | 8 px 8 px 8 px, 25 % svart    | Nyhetsbilde og Mona Lisa                       |
| `shadow-strip`      | 4 px opp og ned, 25 % svart   | Sponsorstripa under toppbildet                 |
| `shadow-strip-soft` | 9 px 3 px 4 px, 25 % svart    | Det nederste «SEND INN»-båndet                 |
| `shadow-pink`       | 8 px 8 px 8 px, rosa 500      | Det øverste «SEND INN»-båndet                  |

`rounded-frame` (50 px) brukes bare på Mona Lisa-rammen.
`rounded-portrait` (31 px) brukes bare på Mona Lisa-portrettet på `/overhort`.

## Forsiden

Rekkefølgen er satt av Figma: toppbilde, sponsorstripe, arrangementer, nyheter og Overhørt.

- Bakgrunnen med rutenett er `graph-paper` i `apps/web/src/styles.css`: røde linjer hver 72. px.
- Arrangementer: fem kort. De kommende vises først, med det som er lengst fram i tid først, og så de siste som har vært (`pickLandingEvents`).
- Nyheter: Figma har blå 500 bak, men hvit tekst på 20 px gir bare 3,4:1 der. Seksjonen bruker derfor `primary` (blå 600, 4,9:1).
- Overhørt: sitatene vipper 5 px (`animate-bob-*`, fra Figma), «SEND INN»-båndet glir (`animate-marquee`), og Mona Lisas pupiller følger musa. Alt står stille med `prefers-reduced-motion`.
- På forsiden blir logoen i header en pil til toppen så snart man har bladd.
- Feiler API-et, viser seksjonen en kort melding, og resten av siden virker.

## Arrangementer

Figma har listesiden («arragementer»), men kortene er tomme rammer og detaljsiden er ikke tegnet.

- Toppfeltet er blå 500 og 512 px høyt, som i Figma. Figma har «(BILDE)» der. Til et bilde kommer, står sidetittelen der (`PageBanner`).
- «KOMMENDE» (30 px) og «TIDLIGERE» (24 px) med kort i tre kolonner, 436 px brede og 14 px mellom. Tidligere arrangementer vises seks om gangen med «Vis flere».
- Kortet er det samme som på forsiden (`EventCard`): bilde med kantlinje og tittel og dato under. På forsiden har det skygge (`raised`), i rutenettet ikke, fordi 14 px mellom kortene er for lite til skyggen.
- Detaljsiden er satt sammen av de samme delene: bildet til venstre, tittel med `text-display`, fakta i en liste, en boks med påmeldingsstatus og beskrivelsen som markdown (`MarkdownView`).
- Påmeldingsstatus regnes ut i `apps/web/src/lib/registration.ts`, med tester.

## Nyheter

Figma har listesiden («nyheter») med et tomt toppbilde («(BILDE)») og overskriften «NYHETER» i rosa 500 med skygge i rosa 900, 72 px fra kanten. Selve lista og detaljsiden er ikke tegnet.

- Toppbildet er utelatt til Leonardo har et bilde. Overskriften står øverst (`PageHeading`).
- Lista viser åtte nyheter om gangen, med bilde til venstre (512 × 361, som på forsiden) og dato, tittel og ingress til høyre. På mobil står bildet over teksten.
- Detaljsiden har dato, tittel i samme stil som overskriften, bilde, ingress i kursiv og brødtekst som markdown.

## Overhørt

Figma har siden («overhørt»): overskrift, Mona Lisa til høyre og sitater på rutenett under.

- Overskriften er blekk med skygge i rosa 600. Under står et skjema (`SubmitForm`): sitat (maks 500 tegn, med teller) og «Hvem sa det?» (valgfritt). Etter innsending tømmes feltene og en takk vises.
- Mona Lisa (`/figma/mona-lisa.webp`, 390 × 582) har `rounded-portrait`, kantlinje og `shadow-card-soft`. På mobil står hun under skjemaet.
- Sitatene vises tolv om gangen med «Vis flere» (`Quote`, `font-mono`). Forsiden viser de fire nyeste på de faste plassene fra Figma, og ingen når lista er tom.
- Bare godkjente sitater vises ([ADR-0165](adr/0165-overhort-anonymt-og-godkjent.md)).

## Stillingsannonser og TheSign

Figma har ingen av sidene. De er satt sammen av delene over.

- Stillingsannonser: blå `PageHeading`, ti annonser om gangen med «Vis flere». Bare annonser med frist i dag eller senere vises. Detaljsiden har logo, `FactList`, «Søk på stillingen» og beskrivelsen som markdown. Utløpte annonser får en melding i stedet for knappen.
- TheSign: forsidene i A4-format (`aspect-210/297`), fire i bredden på store skjermer og to på mobil. Klikk åpner PDF-en i ny fane. Mangler forsiden, står «THESIGN» i rosa ([ADR-0166](adr/0166-thesign-bruker-toddel.md)).
- Lange ord i sidetitler deles med myk bindestrek der de skal deles, som «Stillings-annonser».

## Om Leonardo

Figma har ingen av sidene. Teksten er skrevet om fra den gamle siden.

- `/om-leonardo`: blå tittel, tre avsnitt, tre `LinkCard` (styret, komiteer, bedrifter) og kontaktinfo i `FactList`. Vitruvius-mannen står svakt bak på store skjermer, som i menyen.
- `/om-leonardo/styret`: ett kort per verv, tre i bredden. Uten bilde vises initialene i en blå sirkel. Et verv uten noen står som «Ledig» ([ADR-0167](adr/0167-styret-offentlig-vervliste.md)).
- `/om-leonardo/komiteer`: komiteer og undergrupper fra `/api/groups`, to i bredden.
- Faste opplysninger om foreningen (org.nr., adresse, e-poster) står i `apps/web/src/lib/org.ts`.

## Skjemaer

Overhørt, Si fra og For bedrifter bruker de samme delene i `apps/web/src/components/form/form-parts.tsx`.

- Felt har 2 px blekk-kant, ingen runding og 16 px tekst, så iOS ikke zoomer (`inputClass`, `textareaClass`).
- Skjemaet sjekker de viktigste feltene før sending og sier hva som mangler i én setning. Feil fra API-et oversettes: 429 sier hvor lenge man må vente, 400 sier hva som er feil, og alt annet gir en e-postadresse å bruke i stedet.
- Etter sending tømmes feltene, og takken vises der feilen ellers ville stått.
- Si fra og For bedrifter har skjemaet i en ramme ved siden av eller under teksten. Bedriftsskjemaet regner ut de fire neste semestrene selv (`upcomingSemesters`). I desember starter lista på våren etter.

## Bevegelse

Felles easing ligger i `styles.css` (`--ease-out`, `--ease-in-out`, `--ease-drawer`), og inngangsanimasjon gjøres med `data-slot="reveal"` og `data-slot="stagger"`. Alt respekterer `prefers-reduced-motion`. Figma beskriver tre egne animasjoner, som lages når forsiden bygges:

- logoen snur seg til en pil til toppen når man blar;
- L-en i «les mer»-pila dyttes mot høyre ved hover;
- «SEND INN»-båndet glir mot venstre.

## Komponenter

Komponentene i `packages/ui` er shadcn på Base UI. De arver fargene og hjørnene over.

Rammen rundt alle sider ligger i `apps/web/src/components/site`. Lenkene står i `apps/web/src/lib/navigation.ts`, så header og meny endres ett sted.

| Komponent                        | Til                                                                                          | Ikke til                             |
| -------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------ |
| `SiteHeader`                     | Blå toppstripe med logo, tre lenker (skjult under `lg`), meny og innlogging                  | Sidespesifikke knapper               |
| `SiteMenu`                       | Panelet fra høyre med alle seksjoner og «Om Leonardo», med Vitruvius-mannen bak              | Undermenyer på enkeltsider           |
| `SiteFooter`                     | «Har du opplevd noe ugreit?», «si fra!», samarbeidspartnere og ordmerket                     | Kontaktinfo per side                 |
| `NotFound`                       | 404-siden                                                                                    | Feil fra API-et                      |
| `LogoMark`, `LogoArrow`          | Logoen som SVG i `currentColor`, og som pil der L-en dyttes ved hover                        | Bilder av logoen i full størrelse    |
| `SectionHeading`                 | Klikkbar seksjonstittel med `text-display`                                                   | Sidetitler                           |
| `EventCard`                      | Arrangementskort med bilde, tittel og dato, lenker til detaljsiden                           | Nyheter                              |
| `EventGrid`                      | Kort i én, to eller tre kolonner                                                             | Den sidelengse lista på forsiden     |
| `PageBanner`                     | Blått toppfelt med sidetittel på listesider                                                  | Forsiden                             |
| `NewsItem`                       | Én nyhet i lista, lenker til nyheten                                                         | Nyheten på forsiden (blå flate)      |
| `PageHeading`                    | Sidetittel med `text-display` og skygge: rosa (som «NYHETER» i Figma), blå eller blekk       | Seksjonstitler på forsiden           |
| `FactList`                       | Fakta på detaljsider: etikett i versaler til venstre, verdi til høyre                        | Lange tekster                        |
| `ctaClass`                       | Blå pilleknapp med skygge for hovedhandlingen på en side                                     | Flere knapper ved siden av hverandre |
| `Quote`                          | Ett Overhørt-sitat i `font-mono`, med hvem som sa det                                        | Vanlig brødtekst                     |
| `SubmitForm`                     | Skjemaet for å sende inn et sitat                                                            | Andre skjemaer                       |
| `LinkCard`                       | Stort klikkbart kort med tittel, pil og en setning, for undersider                           | Lister med mange elementer           |
| `PositionCard`                   | Ett styreverv med bilde eller initialer, navn, beskrivelse og e-post                         | Vanlige medlemmer                    |
| `GroupCard`                      | Én komité eller undergruppe med beskrivelse og e-post                                        | Styreverv                            |
| `Field`                          | Etikett, felt og hjelpetekst. «(valgfritt)» legges til med `optional`                        | Avkrysning                           |
| `CheckboxField`, `CheckboxGroup` | Avkrysning med navn for skjermlesere, enkeltvis eller i gruppe med overskrift                | Valg av ett av flere                 |
| `SubmitButton`, `FormFeedback`   | Send-knapp som viser «Sender …», og takk eller feil i en `aria-live`-sone                    | Knapper som ikke sender skjema       |
| `AuthLayout`                     | Tittel og tekst til venstre, skjema i ramme til høyre. Brukes av innlogging og passordsidene | Sider med mer enn ett skjema         |
| `UserButton`                     | Person-ikon i toppmenyen, eller initialer og bilde når man er logget inn                     | Andre lenker i menyen                |
| `RegistrationPanel`              | Påmelding, venteliste, betaling og avmelding på arrangementssiden                            | Lister over arrangementer            |
| `JobItem`                        | Én stillingsannonse i lista, med logo, type, sted, trinn og frist                            | Arrangementer                        |
| `CompanyLogo`                    | Bedriftslogo på hvit flate, eller forbokstaven når logo mangler                              | Profilbilder                         |
| `LoadMore`                       | «Vis flere»-knapp under lister, med feilmelding                                              | Sidenummer                           |
| `BackLink`                       | «← Alle …»-lenke øverst på detaljsider                                                       | Hovedmenyen                          |

Bilder fra Figma ligger i `apps/web/public/figma` og brukes med faste `width` og `height`, så siden ikke hopper når de lastes. Ikoner er Lucide (`lucide-react`), som i Figma.

Nye komponenter lages når sidene trenger dem, og føres inn her.
