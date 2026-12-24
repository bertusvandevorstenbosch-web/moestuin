# Ideeën & mist-lijst — Moestuin-app

> Werkdocument van Cruquius Crafts (Bert). Alles hieronder is **bewust nog niet gebouwd**.
> Ideeën worden hier vastgelegd zodat ze niet verloren gaan en kunnen rijpen tot de
> veldtest (2027) zegt dat ze moeten. Elke impuls gaat naar deze lijst, niet de app.

## De toelatings-test (anti-overkill)

Er zijn al te veel apps waar je misschien maar 10% van gebruikt — deze app moet het
omgekeerde zijn: saai, klein, en 100% gebruikt. Een nieuw idee mag alleen in de app als
het op alle drie de vragen **ja** antwoordt:

1. Stáákt het een tuinmoment?
2. Kost het minder dan 10 seconden in gebruik?
3. Kan het niet met wat er al is?

Drie keer ja → bouwen. Anders → op deze lijst.

## Verdienmodel (na het testjaar)

| Laag | Prijs | Inhoud |
|---|---|---|
| 1 — Gratis | €0 | Gelimiteerd (±10 gewassen). **Geen reclame.** |
| 2 — Volledig | €9,99 eenmalig | Offline, lokaal, alle functies. Kennisbank groeit gratis mee via updates. |
| 3 — Sync | €1,49/maand of €9,99/jaar | Sync tussen apparaten en tuin-genoten. |

- Domeinnaam is al in bezit; app draait via GitHub Pages
- Android eerst, iOS later ("crapple")
- De €9,99 koopt geen knopjes maar een kennisbank die meegroeit

## Sync-ontwerp (Laag 3) — het Henkie & Miep-scenario

*Uitgedacht, nog niet gebouwd. Grootste sprong: introduceert accounts en een server.*

- **Sync hoort bij de tuin, niet bij de persoon.** Eén tuin = één abonnement.
- Henkie koopt Laag 2, neemt sync, maakt een "tuin" aan en krijgt een
  **uitnodigingscode**. Miep installeert de app (gratis), vult de code in en zit
  in dezelfde tuin.
- **Niet beide kopen**: Laag 2 + sync per huishouden/tuin. De app is een PWA —
  afdwingen is toch niet mogelijk; eerlijk aanbieden is de groei-motor
  (mede-tuinders zien de volledige app en vertellen het verder). Wie een eigen
  tweede tuin wil, koopt zelf Laag 2.
- **Techniek, simpel gehouden:**
  - Data blijft lokaal (zoals nu); de server is **dom**: hij bewaart alleen een
    versleuteld pakket per tuin en deelt het uit — hij kijkt niet mee
    (past bij "de tuinder is eigenaar van zijn data")
  - Sync bij openen van de app en na wijzigingen
  - **Botsingen**: laatste schrijver wint, per onderdeel (gewas, taak, zakje
    apart). Twee mensen bewerken zelden hetzelfde zakje tegelijk; logboek is
    toevoegen en kan nooit data verliezen
  - Foto's: klein (±30 kB), één keer uploaden, reizen mee

## Webshop-samenwerking (Feggies)

*De adventskalender van 2025 kwam al van Feggies — alle zakjes zitten al in de
kennisbank. Dat is de pitch.*

- **Geen per-zaad deeplinks** (onderhoudsval); geen echte webshop-integratie
  (API/voorraad/betalen = "de rare versie")
- Wel: aparte sectie in de app met **partner-link + beschrijving**, en de webshop
  linkt terug naar de app. Eventueel kortingscode **CRUQUIUS**
- Feggies past bij de app-filosofie: biologisch, herproduceerbaar zaad,
  "de tuinder is eigenaar"
- **Pas na het testjaar** benaderen, met een werkende demo

## Leer-modus (v3)

De app rekent per gewas **Bert's eigen gemiddelde** uit zijn eigen historie
(zaai→oogst, tray→uitplant) en gebruikt dat in plaats van de generieke
GROEIDUUR-tabel. "De natuur laat zich niet sturen" — eigen data is weten,
generieke tabellen zijn gokken.

- Wacht op **2 seizoenen data**; niet eerder bouwen
- Vereist dat de registratie (zaaidatum, uitplantdatum, oogst) nu al netjes
  blijft — datamodel is er klaar voor

## Kennisbank-aanvraagknop

*Bert's idee (december): als een zaad/gewas niet in de kennisbank staat, een knop
"aanvragen" die automatisch een mail naar Bert stuurt.*

- **Waarom goed**: de kennisbank groeit dan mee met wat gebruikers écht missen —
  gratis requirements-verzameling. En het lost een eerlijk gat op: substring-match
  kan niet alles vangen, soms staat het er gewoon (nog) niet in
- **Techniek, serverloos**: géén backend nodig — een `mailto:`-link met het
  ingetypte gewas (en evt. ras) alvast in de body. Werkt offline-vriendelijk,
  past bij "de app is lokaal", en Bert ziet aanvragen in zijn eigen inbox
- **Wacht op**: het testjaar. Bij meerdere gebruikers wordt dit een mailbox vol
  aanvragen — dan pas bouwen, en evt. combineren met de webshop-partner-sectie
  ("staat niet in de bank? bestel het zaad bij Feggies")
- **Toelatings-test**: vraag 1 ja (je wilt telen en de bank kent het niet),
  vraag 2 ja (één tik), vraag 3 twijfel — informatie staat deels al in de
  ouderwetse hint. Daarom: op de lijst, niet in de app

## Foto's in IndexedDB (GEBOUWD, dec 2026)

*Bert, dec 2026: "Jij mag niet meer raden. Maar als ik ook tussentijds dingen
wil loggen met foto's, dan is die 5 MB bij lange na niet genoeg." De opslag-kaart
stond op 61% gebruikt, grotendeels foto's. Dit was de eerste mist-lijst-item die
promoveerde naar echt bouwwerk — loggen-met-foto is een echt tuinmoment.*

- **Wat er staat**: foto's leven in IndexedDB (`moestuin-fotos`, veel ruimte —
  honderden MB's); in de data staat alleen een verwijzing (`f:...`)
- Bij opstarten worden alle foto's in een cache geladen; bestaande data-URL's
  migreren één keer automatisch, dubbele foto's delen één opslagplek
- **GC**: foto's waarnaar nergens meer verwezen wordt, worden bij de volgende
  start automatisch opgeruimd (delen van foto's via kopieer/archief blijft veilig)
- **Back-up**: het back-upbestand bevat de foto's automatisch (verwijzingen
  worden bij export weer ingeplakt) — import leest alles weer in en migreert
- Opslag-kaart toont nu twee regels: gegevens (±5 MB-limiet) en foto's (apart,
  ruim)
- **Fallback**: oude data met inline data-URL's blijft gewoon werken

## Doel bij het zaaien (blad / zaad) — op de mist-lijst

*Bert, dec 2026, bij de tuinkers-zaadteelt: "misschien doel plaatsen bij het
zaaien 🤔 — maar aan de andere kant, hoe vaak zaai je met 2 doelen?"*

- **Zijn eigen toelatings-test antwoordt 'm**: vraag 3 — het kan met wat er al
  is. Het opmerking-veld bij het gewas ("zaadteelt") en het logboek vangen het
  moment; de zaadteelt-hint staat al bij het zakje (tuinkers: bruine peulen
  ±12 weken na buiten-zaaien)
- Een doel-veld **zonder gekoppeld gedrag** is administratie voor de database,
  niet voor de tuin — en mét gedrag (andere groeiduur per doel) moet elk soort
  dubbele waarden krijgen. En: hetzelfde zakje is de ene keer blad, de andere
  keer zaad — het doel wisselt per teelt, niet per zakje
- **Wanneer herbeoordelen**: als het testjaar laat zien dat teelten met een
  afwijkend doel (zaadteelt, blad-loof) vaak voorkomen — dan pas, en dan met
  gedrag gekoppeld aan de verwachte oogstdatum

## Zakjes scannen (hoekdetectie) — op de mist-lijst

*Bert, dec 2026: "ik mis de optie scannen, dan zoekt ie de hoeken en plaatst die
de foto precies in het scherm" — met een screenshot van de document-scan-modus
van zijn camera-app. Zoën scan geeft een strak, rechthoekig zakje in plaats van
een scheve foto.*

- **Toelatings-test**: (1) staakt het een tuinmoment? Nee — een scheve foto
  van een zakje is nog steeds leesbaar. (2) < 10 sec? Ja. (3) kan het niet met
  wat er al is? **Ja, het kan**: de camera-app van de telefoon heeft de
  scan-modus al (Bert's screenshot bewijst het) — foto scannen in de
  camera-app, dan 🖼️ Galerij in de moestuin-app. Of de scan-modus zit
  zelfs in de camera die 📷 Foto maken opent (Samsung/Google hebben
  document-modus in de camera of Foto's)
- **Waarom niet in de app**: de browser heeft geen web-API voor de scan-modus
  van de camera. Zelf bouwen = live camerabeeld (getUserMedia) + randherkenning
  (Sobel/Hough) + perspectief-correctie + touch-UI om de hoeken te verslepen:
  honderden regels wiskundige code voor één knop. Met een library (OpenCV.js)
  praat je over 8+ MB — de hele app is nu 553 kB
- **Wanneer alsnog bouwen**: als het testjaar leert dat scheve zakjes-foto's
  echt storen (Anita's foto's als toets), dan eerst een simpele versie:
  bijsnijden na het kiezen (vier hoeken verslepen), nog zonder automatische
  hoekdetectie. Automatische detectie blijft v3-materiaal
- **Les**: 📷 Foto maken + 🖼️ Galerij (PR #83) dekken de vraag voor
  90%; het laatste stukje glans is het niet waard om de app te laten opzwellen

## Bekende beperkingen (bewust geaccepteerd, januari-ronde)

- **Substring-matching**: de kennisbank herkent via "bevat de naam de sleutel?".
  Twee valkuilen:
  - *Botsing*: te algemene sleutel vangt het verkeerde gewas (bijv. "wortel"
    matcht ook "wortelpeterselie"). Specifieke sleutels staan daarom vóór
    algemene (koolrabi vóór kool, sperziebon vóór boon, snijbiet vóór biet) —
    maar dat is met de hand gegokt, niet systematisch gecheckt
  - *Miss*: intypnaam bevat de sleutel niet (bijv. "wilgenroos" vs
    "wilgenroosje" — opgelost met alias in alle tabellen)
- **Botsing-check (januari)**: systematische ronde — alle sleutels tegen alle
  zakjes-namen die Bert heeft ingetypend (de advent-trommel is de testset).
  Botsing → sleutel specifieker maken of volgorde fixen; miss → alias toevoegen
- Taken-dedupe op exacte sjabloon-naam; meerdere tuinders onmogelijk zonder
  backend (dat is precies Laag 3)

## Januari-lijst (na kerst)

- Lufa zaaimanden toevoegen (groeiduur 20 bestaat al; zakjes pas na 24 dec).
  Augurk is al afgerond: "Profi 1" zat in de voorraad en zit sinds dec in de bank
- Overige adventzaden: grootste deel zat er al in (8 zakjes dec + venkel);
  wat in januari bijkomt volgt hetzelfde recept: alle tabellen + alias
- Botsing-check (zie hierboven)
- Perken aanmaken: 4 bakken 80×300, kas 60×270, kleine kas 60×80, venkel apart,
  tomaten mogelijk buiten (5 planten), komkommers/lufa/augurken in kas aan koorden
- Half A4'tje testinstructie voor Anita (lage drempel om problemen door te geven)
- Suzanne pas werven als ze echt begint met telen

## 2027 — het testjaar

- Testers: **Bert** (voedselvoorziening) + **Anita** (buurvrouw, telt actief,
  wilige tester) + eventueel **Suzanne** (wachten tot ze begint)
- Eén volledig groeiseizoen; alles dat mist → mist-lijst → v3
- Daarna pas: publiceren, verdienmodel, webshop-partnership

## Internationale uitbreiding (2028/2029 — verre horizon)

*Bert, dec 2026: "dit gaan we op zeker nu niet doen, dit is pas op zijn vroegst
voor 2028, maar realistisch niet voor 2029."* De haalbaarheid is wel al even
bekeken, zodat het een rijp plan is als de tijd er is — geen droom zonder cijfers.

**Volgorde: eerst meertalig, dan klimaatzones.**

**Tussenstap (Bert, dec 2026): bij de livegang direct tweetalig NL/EN.**
"Ik wil hem wel 2 talig maken — hoop expats in Nederland, en dat zet de deur
op een kier voor internationaal en kijken of er vraag is."

- Slim: de expat-groep in NL tuint in hetzelfde klimaat — **geen zone-werk
  nodig**, alleen de taal-laag. De kennisbank kan ongewijzigd blijven
- Tegelijk is het een **gratis vraag-test**: hoeveel Engelstaligen pakken 'm?
  Als dat aantal groeit, is dat het echte signaal om door te gaan naar
  meerdere talen en zones; als het stilblijft, kost de tweetaligheid bijna niets
- Interface-refactor (vertaalwoordenboek) is dan al deels gedaan vóór de
  tweede taal er echt aan moet geloven

1. **Meertalig** (goedkoopst, grootste bereik):
   - Interface: ~2314 regels app.js met hardcoded NL-strings → vertaalwoordenboek.
     Saaie mechanische refactor, paar dagen tot een week met AI-hulp
   - Kennisbank-inhoud (zaaiinfo, taken, plagen): 139 entries + taak-teksten —
     geen vertaalwerk maar inhoudelijk werk per taal
2. **Klimaatzones** (zwaarder):
   - Code is meevallend: "zone" als instelling, per tabel een zone-variant
   - Maar elke zone = een tweede kennisbank. ZAAISCHEMA, ZAAIMAANDEN, vaste
     momenttaken (knoflook 1 juni, spruitkool 20 aug — klimaat-gebonden data),
     GROEIDUUR, WATERBEHOEFTE, PLAGEN-timing: niet schuiven maar opnieuw
     uitzoeken, door iemand die dáár tuiniert
   - Per zone één doen, met een zone-echte tuinder als mede-auteur — de
     Nederlandse kennisbank wordt dan het formaat dat anderen invullen

**Waarom deze volgorde**: het testjaar 2027 bewijst eerst dat de kern klopt in
één taal en één klimaat. De scheiding data.js ↔ app.js is al de naad waar talen
en zones later tussenschuiven.

## Aflever-ritueel (PWA → APK-verhuis)

*Bert's plan (december): als de app als APK verschijnt, wordt de PWA niet
zomaar weggegooid — wie 'm heeft, verdient een fatsoenlijk afscheid.*

1. **Laatste PWA-update (±1 maand vóór de verhuizing)**: app blijft volledig
   functioneel, maar toont een melding op het startscherm:
   - "Deze app verhuist naar een losse app. Maak nu een backup."
   - **Vastgelegde einddatum** na welke de melding prominent blijft staan
   - Service worker: nieuwe `CACHE_NAAM` deployen zódat de melding iedereen
     bereikt zolang ze nog verbinding hebben (gecached versies blijven anders
     gewoon de oude app tonen)
2. **Backup die de nieuwe versie kan lezen**: zelfde `moestuin-data-v1`-formaat
   in de APK, zodat import gewoon doorgaat en niemand data kwijtraakt
3. **Daarna**: GitHub Pages houdt alleen de verhuis-boodschap over
   (niet weggooien — het bordje is de weg voor wie later komt)

### De 10-keuze: sluiten, nooit wissen

Wie meer dan **±10 gewassen** overzet naar de gratis Laag 1 van de nieuwe app:

- Kiest er 10 om actief te houden, óf koopt de upgrade en behoudt álles
- **De rest wordt vergrendeld, niet verwijderd**: "🔒 Upgrade om terug te halen"
  — het volledige backup-bestand blijft immers op hun toestel staan
- Betalen → alles komt terug, inclusief logboek en oogst-historie
- Waarom: verwijderen van jaren tuinwerk voor €10 is geen conversie, dat is
  een boze mail. Vergrendelen voelt als wachten; wissen voelt als diefstal

## Bewust NIET gebouwd (en waarom)

| Idee | Waarom niet |
|---|---|
| Bed-grid visueel slepen | Grapje, geen tuinmoment |
| AI-fotodiagnose | Gimmick, past niet bij 10-seconden-test |
| Meerdere tuinders | Onmogelijk zonder backend = Laag 3 |
| Weerherinneringen | Weer-data is er (Open-Meteo), maar push-bommen storen |
| Ads in de gratis laag | Tegen de filosofie; Laag 1 blijft reclamevrij |
