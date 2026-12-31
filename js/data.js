// Vaste naslagdata voor de Moestuin-app (Nederlands klimaat).

const GEWASFAMILIES = {
  "nachtschade": ["tomaat", "aardappel", "paprika", "aubergine", "peper", "jalap", "physalis", "tomatillo", "habanero"],
  "kruisbloemigen": ["kool", "broccoli", "bloemkool", "radijs", "rucola", "paksoi", "koolrabi", "spruit", "spruitjes", "aziatische salade", "waterkers", "tuinkers", "rammenas"],
  "vlinderbloemigen": ["boon", "bone", "bonen", "erwt", "erwtje", "kapucijner", "tuinboon", "snijboon", "prinsessenboon", "lupine"],
  "cucurbitaceae": ["komkommer", "augurk", "courgette", "pompoen", "meloen", "kalebas", "lufa", "luffa", "loofah"],
  "valeriaanfamilie": ["veldsla"],
  "grassen": ["mais", "tarwe", "gerst"],
  "kamperfoeliefamilie": ["blauwe knoop", "succisa", "beemdkroon", "knautia"],
  "composieten": ["sla", "andijvie", "witlof", "artisjok", "zonnebloem", "endive", "cosmos", "schorsener", "kamille"],
  "leliefamilie": ["ui", "uitje", "knoflook", "prei", "sjalot", "bieslook"],
  "wortelfamilie": ["wortel", "peen", "pastinaak", "venkel", "peterselie", "karwij", "selderij", "dille", "koriander"],
  "bietfamilie": ["biet", "rode biet", "spinazie", "snijbiet", "mangold", "wortelraap"],
  "overig": []
};

// langste match wint: specifiek ("tuinboon") slaat generiek ("boon") en de
// "ui" van s-u-i-ker / t-u-i-n-b-o-o-n — tabelvolgorde is daarmee niet meer kritiek
function langsteMatch(n, tabel) {
  let beste = null;
  for (const [sleutel, waarde] of Object.entries(tabel)) {
    if (sleutel === "overig") continue;
    if (n.includes(sleutel) && (!beste || sleutel.length > beste.sleutel.length)) {
      beste = { sleutel, waarde };
    }
  }
  return beste;
}

function gewasFamilie(naam) {
  const n = (naam || "").toLowerCase();
  let beste = null, besteFamilie = null;
  for (const [familie, leden] of Object.entries(GEWASFAMILIES)) {
    if (familie === "overig") continue;
    for (const lid of leden) {
      if (n.includes(lid) && (!beste || lid.length > beste)) {
        beste = lid.length;
        besteFamilie = familie;
      }
    }
  }
  return besteFamilie || "overig";
}

const MAANDNAMEN = [
  "januari", "februari", "maart", "april", "mei", "juni",
  "juli", "augustus", "september", "oktober", "november", "december"
];

// Zaaischema per maand (gemiddeld Nederlands klimaat).
const ZAAISCHEMA = {
  1:  { zaai: [], plant: ["stokuien (onder glas)"], oogst: ["winterpostelein", "andijvie (dekfol)"] },
  2:  { zaai: ["pepers", "paprika's", "aubergines (binnen)", "tomaten (binnen, late maand)"], plant: [], oogst: ["wintergroenten", "peterselie"] },
  3:  { zaai: ["erwten", "wortels", "radijs", "spinazie", "sla (onder glas)", "stokbonen (onder glas)"], plant: ["aardappelen (vroeg)", "uitjes", "sjalotten"], oogst: ["spruitjes", "winterkool", "prei"] },
  4:  { zaai: ["wortels", "radijs", "sla", "bieten", "erwten", "koolsoorten", "snijbiet", "tuinkers (of binnen op katoen)", "courgettes (onder glas, late maand)"], plant: ["aardappelen", "uienzetten"], oogst: ["radijs", "spinazie", "lente-uitjes"] },
  5:  { zaai: ["bonen", "maïs", "komkommers (buiten, late maand)", "courgettes", "sla (om de paar weken)"], plant: ["tomaten (buiten, na ijsheiligen)", "paprika", "komkommer"], oogst: ["radijs", "sla", "vroege aardappelen (late maand)"] },
  6:  { zaai: ["bonen", "sla", "wortels (late maand)", "radijs", "andijvie"], plant: ["pompoenen", "koolsoorten", "prei"], oogst: ["sla", "radijs", "eerste courgettes", "doperwten"] },
  7:  { zaai: ["sla (zomersla)", "andijvie", "spinazie (late maand)", "radijs", "herfstbieten"], plant: ["herfstprei"], oogst: ["tomaten", "courgettes", "bonen", "komkommers", "aardappelen"] },
  8:  { zaai: ["spinazie", "winterpostelein", "veldsla (overwintert)", "sla (onder glas)", "rammenas", "winteruitjes"], plant: [], oogst: ["tomaten", "paprika", "courgettes", "pompoenen (late maand)", "bieten", "prei"] },
  9:  { zaai: ["winterradijs", "sla (late maand)", "spinazie"], plant: ["aardbeien (nieuwe planten)", "winterprei"], oogst: ["pompoenen", "tomaten", "bonen", "koolrabi", "maïs"] },
  10: { zaai: ["winteraandijvie (late maand)"], plant: ["knoflook", "winteruitjes"], oogst: ["pompoenen", "knolselderij", "late koolsoorten", "bieten (voor de vorst)"] },
  11: { zaai: [], plant: ["knoflook (late maand)", "winterprei"], oogst: ["spruitjes", "winterkool", "late prei", "wortelen (voor de vorst)"] },
  12: { zaai: [], plant: [], oogst: ["spruitjes", "winterkool", "prei", "pastinaak (na vorst zoeter)"] }
};

const PLAGEN = [
  {
    naam: "Bladluis",
    herkennen: "Kleine (groene, zwarte of grijze) insecten in dichte groepen op jonge scheuten en bladonderkanten. Blad krult en wordt kleverig (honingdauw).",
    aanpak: "Afspuiten met water, lieveheersbeestjes aanlokken, brandnetel- of zeepoplossing spuiten. Sterke planten houden er minder last van."
  },
  {
    naam: "Slakken (naaktslakken)",
    herkennen: "Zilverkleurige slijmsporen en gaten in blad, vooral na regen en 's nachts. Jonge plantjes kunnen in één nacht kaal worden.",
    aanpak: "'s Avonds of vroeg in de ochtend handmatig rapen, koperlint of scherpe mulch rond gevoelige planten, eendenkroosvijver in de buurt vermijden. Vochtplaatsen opdrogen."
  },
  {
    naam: "Witte vlieg",
    herkennen: "Kleine witte vlindertjes die opvliegen als je het blad raakt, plus witte poppjes op de onderkant van blad. Vaak in kas of serre.",
    aanpak: "Gele plakstrips ophangen, aangetast blad verwijderen, natuurlijke vijanden (Encarsia) inzetten in de kas."
  },
  {
    naam: "Meeldauw",
    herkennen: "Witgrijs poederachtig laagje op de bovenkant van blad. Blad wordt daarna geel en droogt. Vooral bij droog, warm weer.",
    aanpak: "Aangetast blad direct weghalen (niet op de compost), planten meer ruimte en lucht geven, onder i.p.v. bovenop de bladeren gieten. Melkverdunde spray kan helpen."
  },
  {
    naam: "Valse meeldauw",
    herkennen: "Geelachtige vlekken aan de bovenkant van het blad met een paarsgrijze dons aan de onderkant. Komt vooral voor bij nat weer.",
    aanpak: "Aangetaste bladeren verwijderen, regenscherm of overkapping bij gevoelige gewassen (sla, ui), niet 's avonds gieten."
  },
  {
    naam: "Rupsen (koolwitje)",
    herkennen: "Gaten in koolbladeren en kleine zwarte streepjes (poep). Groene rupsen op de bladonderkant; bij kool vaak eitjes in legsel.",
    aanpak: "Eitjes en rupsen handmatig zoeken en verwijderen, insectengaas over de koolbedden, vogels aanlokken. Bt-preparaat is een biologisch middel bij ernstige aantasting."
  },
  {
    naam: "Aardappelziekte (phytophthora)",
    herkennen: "Bruine watervlekken op blad met witte schimmelrand aan de onderkant, vooral vochtig warm weer. Knollen worden bruin en rottend.",
    aanpak: "Aangetaste planten direct verwijderen (afvoeren, niet composteren), resistente rassen kiezen, niet bovenop de bladeren gieten, voldoende plantafstand."
  },
  {
    naam: "Mijnvlieg",
    herkennen: "Windinge, lichtgekleurde gangen (minen) in het blad, gemaakt door kleine larfjes. Vooral bij sla, biet en spinazie.",
    aanpak: "Aangetaste bladeren verwijderen, insectengaas over gevoelige gewassen, niet te dicht op elkaar planten."
  },
  {
    naam: "Egelantierzwam / verticillium (verwelkingsziekte)",
    herkennen: "Plant verwelkt ondanks voldoende water, vaak aan één kant. Vaatbundels in de stengel zijn bruinig door gekleurd hout.",
    aanpak: "Geen remedie: aangetaste planten verwijderen. Voorkom via vruchtwisseling en gezonde bodem. Niet meerdere jaren achter elkaar dezelfde familie op een perk."
  },
  {
    naam: "Mieren met bladluizen",
    herkennen: "Mieren lopen op en neer over planten die ook bladluizen hebben: ze 'melken' de luizen en beschermen ze.",
    aanpak: "Bladluizen bestrijden zodat de mieren geen voedsel meer hebben, mierenhoop verplaatsen met een pot, plakband rond stelen bij fruitbomen."
  }
];

const TAAKSJABLONEN = [
  { naam: "Watergeven", freqDagen: 2 },
  { naam: "Onkruid wieden", freqDagen: 7 },
  { naam: "Bemesten (compost)", freqDagen: 30 },
  { naam: "Mulch aanleggen", freqDagen: 60 },
  { naam: "Dieven (stamtomaat)", freqDagen: 7 }
];

// Stamtomaten moeten gekeurd worden (dieven eruit), struiktomaten niet.
// Expliciete keuze (stam/struik in het formulier) wint; zonder keuze valt het terug op
// naam-herkenning: "stam" in soort of ras, naast "tomaat" — bijv. "stamtomaat", ras "Stam F1".
function heeftDieven(naam, ras, type) {
  if (type === "stam") return true;
  if (type === "struik") return false;
  const n = ((naam || "") + " " + (ras || "")).toLowerCase();
  return n.includes("tomaat") && n.includes("stam");
}

// Speciale taken per gewas, naast de standaardsjablonen. Twee soorten:
// - herhaal: wekelijkse taak zodra het gewas echt groeit (niet in tray, niet nog "gezaaid")
// - moment: eenmalig op een datum (maand/dag = vaste kalenderdatum, wekenNaZaai = x weken na zaai/poot)
const SPECIALETAKEN = [
  { match: "komkommer", herhaal: [{ naam: "Uitbijters & leiden", freqDagen: 7 }] },
  { match: "augurk", herhaal: [{ naam: "Uitbijters & leiden", freqDagen: 7 }] },
  { match: "meloen", herhaal: [{ naam: "Uitbijters & leiden", freqDagen: 7 }] },
  { match: "luffa", herhaal: [{ naam: "Uitbijters & leiden", freqDagen: 7 }] },
  { match: "knoflook", als: "schaal", moment: [{ naam: "Knoflook: schaal (bloemstel) eruit", maand: 6, dag: 1 }] },
  { match: "spruit", moment: [{ naam: "Spruitkool toppen (kop eruit)", maand: 8, dag: 20 }] },
  { match: "tuinboon", moment: [{ naam: "Tuinboon toppen (tegen de luis)", wekenNaZaai: 10 }] },
  { match: "aardappel", moment: [
    { naam: "Aanaarden (1e keer)", wekenNaZaai: 4 },
    { naam: "Aanaarden (2e keer)", wekenNaZaai: 7 }
  ] },
  { match: "prei", moment: [
    { naam: "Prei ophogen (1e keer)", wekenNaZaai: 8, vanafUitplant: true },
    { naam: "Prei ophogen (2e keer)", wekenNaZaai: 12, vanafUitplant: true }
  ] }
];

// Hardneck-knoflook schiet bloemstel (schaal) en moet dat verliezen voor grotere bollen;
// softneck doet dat niet. Expliciete keuze wint; zonder keuze gaat de app uit van hardneck.
function heeftSchaal(naam, ras, type) {
  if (type === "hardneck") return true;
  if (type === "softneck") return false;
  const n = ((naam || "") + " " + (ras || "")).toLowerCase();
  return n.includes("knoflook") || n.includes("hardneck");
}

function specialeTakenVoor(naam) {
  const n = (naam || "").toLowerCase();
  return SPECIALETAKEN.filter(s => n.includes(s.match));
}

// Waterbehoefte: hoe vaak een gewas in een gewone week water wil.
// dorstig = elke dag (1), normaal = 2 dagen (standaard), zuinig = 4 dagen. Specifieke sleutels eerst.
const WATERBEHOEFTE = {
  "koolrabi": 2, "sperziebon": 2, "snijbiet": 1,
  "veldsla": 4, "sla": 1, "andijvie": 1, "spinazie": 1, "aziatische salade": 1, "paksoi": 1, "kool": 1,
  "komkommer": 1, "courgette": 1, "meloen": 1, "pompoen": 1, "selderij": 1,
  "radijs": 1, "basilicum": 1, "munt": 1,
  "tuinkers": 1, "knoflook": 4, "ui": 4, "sjalot": 4, "wortel": 4, "pastinaak": 4,
  "boon": 4, "tuinboon": 4, "erwt": 4,
  "kamille": 4, "afrikaantje": 4, "blauwe knoop": 4, "wilgenroosje": 4, "wilgenroos": 4, "beemdkroon": 4, "cosmos": 4, "waterkers": 1, "bonen": 4, "bloemenmengeling": 2, "veldbloemen": 2,
  "venkel": 1, "citroenmelisse": 2, "physalis": 2, "tomatillo": 2, "augurk": 1,
  "lupine": 4, "dropplant": 4, "agastache": 4, "koningskaars": 4, "verbascum": 4, "schorsener": 4,
  "oost-indische kers": 4, "oostindische kers": 4
};

function waterFreqDagen(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, WATERBEHOEFTE);
  return m ? m.waarde : 2;
}

// Companion planting: goede en slechte buren per gewas.
const COMPANION = {
  "tomaat": {
    goed: ["basilicum", "wortel", "selderij", "ui", "peterselie", "afrikaantje", "sla"],
    slecht: ["venkel", "kool", "aardappel", "dille (volgroeid)"]
  },
  "paprika": {
    goed: ["basilicum", "ui", "spinazie", "tomaat", "wortel"],
    slecht: ["venkel", "koolrabi", "venkelzaad"]
  },
  "aubergine": {
    goed: ["bonen", "tijm", "afrikaantje", "paprika"],
    slecht: ["venkel"]
  },
  "sla": {
    goed: ["wortel", "radijs", "aardbei", "komkommer", "ui", "biet"],
    slecht: ["peterselie"]
  },
  "artisjok": {
    goed: ["sla", "erwt", "radijs", "bonen"],
    slecht: ["venkel"]
  },
  "kool": {
    goed: ["ui", "selderij", "biet", "dille", "kamille", "munt", "aardappel"],
    slecht: ["tomaat", "venkel", "aardbei", "stokboon"]
  },
  "broccoli": {
    goed: ["ui", "selderij", "biet", "dille", "kamille"],
    slecht: ["tomaat", "aardbei", "venkel"]
  },
  "boon,sperziebon": {
    goed: ["aardappel", "wortel", "komkommer", "mais", "aardbei", "bonenkruid", "radijs"],
    slecht: ["ui", "knoflook", "venkel", "prei"]
  },
  "erwt": {
    goed: ["wortel", "radijs", "komkommer", "mais", "rapen", "bonenkruid"],
    slecht: ["ui", "knoflook", "prei", "sjalot"]
  },
  "ui": {
    goed: ["wortel", "biet", "aardbei", "sla", "kamille", "paprika"],
    slecht: ["boon", "erwt", "asperge", "salie"]
  },
  "knoflook": {
    goed: ["wortel", "biet", "aardbei", "tomaat", "kamille"],
    slecht: ["boon", "erwt", "prei", "aardappel"]
  },
  "prei": {
    goed: ["wortel", "selderij", "ui", "aardbei"],
    slecht: ["boon", "erwt"]
  },
  "wortel": {
    goed: ["ui", "prei", "sla", "erwt", "tomaat", "salie", "rozemarijn", "radijs"],
    slecht: ["dille", "venkel"]
  },
  "biet": {
    goed: ["ui", "sla", "kool", "koolrabi", "knoflook"],
    slecht: ["stokboon", "mosterd"]
  },
  "aardappel": {
    goed: ["boon", "kool", "mais", "mierikswortel", "afrikaantje", "spinazie"],
    slecht: ["tomaat", "komkommer", "zonnebloem", "venkel", "selderij"]
  },
  "komkommer": {
    goed: ["boon", "erwt", "sla", "ui", "dille", "radijs", "zonnebloem"],
    slecht: ["aardappel", "salie", "venkel"]
  },
  "courgette": {
    goed: ["boon", "erwt", "mais", "bernagie", "afrikaantje"],
    slecht: ["aardappel"]
  },
  "pompoen": {
    goed: ["mais", "boon", "bernagie", "afrikaantje"],
    slecht: ["aardappel"]
  },
  "spinazie": {
    goed: ["aardbei", "erwt", "boon", "bloemkool", "radijs", "paprika"],
    slecht: ["venkel"]
  },
  "aardbei": {
    goed: ["bernagie", "sla", "ui", "spinazie", "boon", "prei"],
    slecht: ["kool", "broccoli", "venkel"]
  },
  "mais": {
    goed: ["boon", "erwt", "komkommer", "meloen", "pompoen", "aardappel"],
    slecht: ["tomaat", "selderij"]
  },
  "radijs": {
    goed: ["sla", "wortel", "erwt", "komkommer", "spinazie", "kervel"],
    slecht: ["hyssop"]
  },
  "venkel": {
    goed: [],
    slecht: ["de meeste gewassen — zet venkel apart"]
  },
  "selderij": {
    goed: ["kool", "prei", "tomaat", "boon", "leek"],
    slecht: ["mais", "aardappel", "pastinaak"]
  },
  "kruiden (basilicum, dille, peterselie)": {
    goed: ["tomaat", "paprika", "kool", "wortel"],
    slecht: ["rue (wijnruit)"]
  }
};

function vindCompanions(naam) {
  const n = (naam || "").toLowerCase();
  for (const [sleutel, info] of Object.entries(COMPANION)) {
    const delen = sleutel.split(",").map(s => s.trim().toLowerCase());
    for (const deel of delen) {
      if (n.includes(deel) || deel.includes(n)) return info;
    }
  }
  return null;
}

// Plantafstanden in cm (ruim genomen, voor moestuin op ruggen/bedden).
const PLANTAFSTAND = {
  "tomaat": 50, "paprika": 40, "aubergine": 50, "peper": 40,
  "kool": 50, "broccoli": 50, "bloemkool": 50, "spruit": 60, "paksoi": 30,
  "koolrabi": 30, "radijs": 5, "rucola": 15,
  "boon": 12, "erwt": 6, "tuinboon": 20,
  "komkommer": 50, "courgette": 90, "pompoen": 120, "meloen": 60,
  "veldsla": 10, "sla": 25, "andijvie": 30, "witlof": 30, "artisjok": 90, "aziatische salade": 5,
  "blauwe knoop": 30, "wilgenroosje": 30, "wilgenroos": 30, "beemdkroon": 35, "jalap": 40, "cosmos": 30,
  "tuinkers": 5, "ui": 10, "knoflook": 10, "prei": 15, "sjalot": 10,
  "wortel": 5, "pastinaak": 10, "venkel": 25,
  "biet": 10, "spinazie": 12, "snijbiet": 30,
  "aardappel": 35, "aardbei": 30, "mais": 35,
  "basilicum": 25, "dille": 25, "peterselie": 15, "selderij": 30, "munt": 30,
  "kamille": 20, "bernagie": 30, "afrikaantje": 20,
  "lupine": 30, "dropplant": 30, "agastache": 30, "koningskaars": 40, "verbascum": 40,
  "citroenmelisse": 30, "physalis": 60, "tomatillo": 60, "schorsener": 10,
  "augurk": 50, "habanero": 40, "oost-indische kers": 30, "oostindische kers": 30, "waterkers": 10, "bonen": 12,
};

function plantAfstand(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, PLANTAFSTAND);
  return m ? m.waarde : 25;
}

// Zaaimaanden per soort (zaai of plant, NL klimaat; onbekende soorten krijgen geen zaai-advies).
// Zaaimomenten per soort: kas = voorzaaien onder glas/binnen, buiten = ter plekke.
// direct: true = niet verplantbaar (penwortel of gevoelig) — meteen op de plek zaaien.
const ZAAIMAANDEN = {
  "tomaat": { kas: [2, 3] }, "paprika": { kas: [2] }, "peper": { kas: [2] }, "aubergine": { kas: [2] },
  "veldsla": { buiten: [8, 9, 10], direct: true }, "sla": { kas: [3, 4], buiten: [4, 5, 6, 7, 8] }, "andijvie": { buiten: [5, 6, 7] }, "witlof": { buiten: [5, 6], direct: true }, "artisjok": { kas: [2, 3], buiten: [4] },
  "aziatische salade": { kas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], buiten: [4, 5, 6, 7, 8, 9], direct: true },
  "blauwe knoop": { buiten: [4, 8], direct: true }, "wilgenroosje": { buiten: [4, 5, 8, 9, 10] }, "wilgenroos": { buiten: [4, 5, 8, 9, 10] }, "beemdkroon": { buiten: [4, 5, 8, 9, 10] }, "jalap": { kas: [2] },
  "radijs": { buiten: [3, 4, 5, 6, 7, 8], direct: true }, "wortel": { buiten: [3, 4, 5, 6], direct: true }, "pastinaak": { buiten: [3, 4], direct: true }, "waterkers": { buiten: [4, 5, 6, 7, 8], direct: true },
  "biet": { buiten: [4, 5, 6, 7], direct: true }, "spinazie": { buiten: [3, 4, 8], direct: true }, "snijbiet": { buiten: [4, 5, 6] },
  "tuinboon": { buiten: [11, 12, 2, 3, 4, 5], direct: true }, "erwt": { buiten: [3, 4, 5], direct: true }, "boon": { buiten: [4, 5, 6], direct: true }, "sperziebon": { buiten: [4, 5, 6], direct: true }, "bonen": { buiten: [4, 5, 6], direct: true },
  "mais": { buiten: [5], direct: true }, "komkommer": { kas: [4], buiten: [5] }, "courgette": { kas: [4], buiten: [5] }, "pompoen": { kas: [4], buiten: [5] }, "meloen": { kas: [4], buiten: [5] },
  "tuinkers": { kas: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], buiten: [4, 5, 6, 7, 8, 9], direct: true }, "ui": { kas: [1, 2, 3], buiten: [4, 8] }, "sjalot": { buiten: [4], direct: true }, "knoflook": { buiten: [10, 11], direct: true }, "prei": { kas: [3, 4] },
  "kool": { kas: [4, 5], buiten: [5, 6] }, "paksoi": { buiten: [6, 7, 8], direct: true }, "spruit": { kas: [4, 5] }, "koolrabi": { kas: [4, 5], buiten: [5, 6] },
  "selderij": { kas: [3, 4] }, "peterselie": { buiten: [3, 4, 5, 6], direct: true }, "koriander": { buiten: [4, 5, 6, 7, 8], direct: true },
  "dille": { buiten: [4, 5, 6, 7], direct: true }, "basilicum": { kas: [4], buiten: [5] }, "munt": { kas: [4], buiten: [5] },
  "kamille": { buiten: [4, 5] }, "bernagie": { buiten: [4, 5], direct: true }, "afrikaantje": { kas: [4], buiten: [5] }, "zonnebloem": { buiten: [4, 5], direct: true }, "cosmos": { kas: [4], buiten: [5] },
  "venkel": { buiten: [4, 5, 6], direct: true }, "lupine": { buiten: [4, 5, 9], direct: true }, "dropplant": { kas: [3, 4], buiten: [5] }, "agastache": { kas: [3, 4], buiten: [5] },
  "koningskaars": { buiten: [4, 5, 9], direct: true }, "verbascum": { buiten: [4, 5, 9], direct: true }, "citroenmelisse": { kas: [3, 4], buiten: [5] },
  "physalis": { kas: [3, 4] }, "tomatillo": { kas: [3, 4] }, "schorsener": { buiten: [3, 4, 5], direct: true },
  "augurk": { kas: [4], buiten: [5] }, "luffa": { kas: [4], buiten: [5, 6] }, "habanero": { kas: [2] }, "oost-indische kers": { buiten: [4, 5], direct: true }, "oostindische kers": { buiten: [4, 5], direct: true }, "bloemenmengeling": { buiten: [4, 5, 6], direct: true }, "veldbloemen": { buiten: [4, 5, 6], direct: true }
};

// normaaliseer: altijd { kas, buiten, direct } of null
function zaaiMaanden(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, ZAAIMAANDEN);
  if (m) {
    const z = m.waarde;
    if (Array.isArray(z)) return { kas: null, buiten: z, direct: false }; // oude data-shape
    return { kas: z.kas || null, buiten: z.buiten || null, direct: !!z.direct };
  }
  return null;
}

// alle maanden waarop ergens gezaaid kan worden (kas of buiten)
function alleZaaiMaanden(zm) {
  if (!zm) return null;
  return [...new Set([...(zm.kas || []), ...(zm.buiten || [])])].sort((a, b) => a - b);
}

// Zaaidiepte in cm (0 = lichtkiemer: niet of amper afdekken) en kiemtemperatuur per soort.
const ZAAIINFO = {
  "tuinboon": { diepte: 5, kiem: "5–15 °C" },
  "sperziebon": { diepte: 3, kiem: "15–25 °C" },
  "snijbiet": { diepte: 2, kiem: "15–25 °C" },
  "bloemkool": { diepte: 0.5, kiem: "15–25 °C" },
  "tomaat": { diepte: 0.5, kiem: "20–25 °C" },
  "paprika": { diepte: 0.5, kiem: "22–28 °C" },
  "peper": { diepte: 0.5, kiem: "22–28 °C" },
  "aubergine": { diepte: 0.5, kiem: "22–28 °C" },
  "veldsla": { diepte: 0.5, kiem: "10–20 °C — kiemt in 1–2 weken; bij te veel warmte lastig, zaai in het najaar" }, "sla": { diepte: 0, kiem: "10–20 °C" },
  "aziatische salade": { diepte: 0.5, kiem: "10–15 °C" },
  "blauwe knoop": { diepte: 0.5, kiem: "koudekiemer — zaai aug, of apr na 2–4 weken koel" },
  "wilgenroosje": { diepte: 0, kiem: "±20 °C — vochtig houden, oppervlakkig zaaien" },
  "wilgenroos": { diepte: 0, kiem: "±20 °C — vochtig houden, oppervlakkig zaaien" },
  "cosmos": { diepte: 0.5, kiem: "18–21 °C — kiemt in 1–2 weken" },
  "beemdkroon": { diepte: 0.5, kiem: "onregelmatig — 2–5 weken koud helpt" },
  "jalap": { diepte: 0.5, kiem: "22–28 °C (voorzaaien in tray)" },
  "andijvie": { diepte: 0, kiem: "10–20 °C" },
  "witlof": { diepte: 1, kiem: "15–20 °C" },
  "artisjok": { diepte: 1.5, kiem: "20–25 °C" },
  "radijs": { diepte: 1, kiem: "10–20 °C" },
  "wortel": { diepte: 0.5, kiem: "10–20 °C" },
  "pastinaak": { diepte: 1, kiem: "10–15 °C" },
  "biet": { diepte: 2, kiem: "10–25 °C" },
  "spinazie": { diepte: 2, kiem: "10–15 °C" },
  "erwt": { diepte: 3, kiem: "5–20 °C" },
  "boon": { diepte: 4, kiem: "15–25 °C" },
  "mais": { diepte: 3, kiem: "18–25 °C" },
  "komkommer": { diepte: 1.5, kiem: "20–25 °C" },
  "courgette": { diepte: 2.5, kiem: "20–25 °C" },
  "pompoen": { diepte: 2.5, kiem: "20–25 °C" },
  "meloen": { diepte: 1, kiem: "22–28 °C" },
  "tuinkers": { diepte: 0, kiem: "18–22 °C — kiemt in 1–3 dagen; dun strooien op katoen of amper afdekken. Zaadteelt: buiten doorzaaien (apr–mei), ±12 weken later de bruine peulen oogsten en laten nadrogen" }, "ui": { diepte: 1, kiem: "10–20 °C — kiemt traag, 2–3 weken; vroeg zaaien onder glas = dikke uien, daarna uitspringen" },
  "sjalot": { diepte: 2, kiem: "10–15 °C" },
  "knoflook": { diepte: 3, kiem: "5–15 °C" },
  "prei": { diepte: 0.5, kiem: "15–20 °C" },
  "kool": { diepte: 0.5, kiem: "15–25 °C" },
  "paksoi": { diepte: 0.5, kiem: "15–25 °C" },
  "spruit": { diepte: 0.5, kiem: "15–25 °C" },
  "koolrabi": { diepte: 0.5, kiem: "15–25 °C" },
  "selderij": { diepte: 0, kiem: "18–22 °C" },
  "peterselie": { diepte: 0.5, kiem: "15–25 °C" },
  "koriander": { diepte: 1, kiem: "15–25 °C" },
  "dille": { diepte: 0.5, kiem: "15–25 °C" },
  "basilicum": { diepte: 0.5, kiem: "20–25 °C" },
  "munt": { diepte: 0.5, kiem: "18–22 °C" },
  "kamille": { diepte: 0, kiem: "10–20 °C" },
  "bernagie": { diepte: 1, kiem: "15–25 °C" },
  "afrikaantje": { diepte: 0.5, kiem: "18–22 °C" },
  "zonnebloem": { diepte: 2.5, kiem: "18–25 °C" },
  "venkel": { diepte: 0.5, kiem: "15–20 °C" },
  "lupine": { diepte: 1, kiem: "15–20 °C" },
  "dropplant": { diepte: 0, kiem: "20–22 °C — lichtkiemer" },
  "agastache": { diepte: 0, kiem: "20–22 °C — lichtkiemer" },
  "koningskaars": { diepte: 0, kiem: "10–20 °C — lichtkiemer" },
  "verbascum": { diepte: 0, kiem: "10–20 °C — lichtkiemer" },
  "citroenmelisse": { diepte: 0, kiem: "20 °C — lichtkiemer, kiemt traag" },
  "physalis": { diepte: 0.5, kiem: "20–25 °C (voorzaaien in tray)" },
  "tomatillo": { diepte: 0.5, kiem: "20–25 °C (voorzaaien in tray)" },
  "schorsener": { diepte: 2, kiem: "10–20 °C — kiemt traag, direct zaaien" },
  "augurk": { diepte: 1.5, kiem: "20–25 °C" },
  "habanero": { diepte: 0.5, kiem: "25–30 °C — kiemt traag (2–4 weken)" },
  "oost-indische kers": { diepte: 2, kiem: "15–20 °C" },
  "oostindische kers": { diepte: 2, kiem: "15–20 °C" }, "waterkers": { diepte: 0.5, kiem: "10–15 °C" }, "bloemenmengeling": { diepte: 0.5, kiem: "15–20 °C — zaaien uit de hand, kiemt in 10–20 dagen" }, "veldbloemen": { diepte: 0.5, kiem: "15–20 °C — zaaien uit de hand, kiemt in 10–20 dagen" },
};
const ZAAIINFO_STANDAARD = { diepte: 1, kiem: "15–25 °C" };

function zaaiInfo(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, ZAAIINFO);
  return m ? m.waarde : ZAAIINFO_STANDAARD;
}

// Houdbaarheid van zaden in jaren, goed bewaard (koel, donker, droog).
const ZAADHOUDBAARHEID = {
  "tuinboon": 4, "artisjok": 3,
  "tuinkers": 4, "ui": 1, "prei": 1, "sjalot": 1, "pastinaak": 1,
  "peterselie": 2, "spinazie": 2, "snijbiet": 2,
  "mais": 3,
  "wortel": 4, "sla": 4, "koriander": 4, "biet": 4, "radijs": 4,
  "kool": 4, "boon": 4, "bonen": 4, "sperziebon": 4, "erwt": 4, "venkel": 4, "dille": 4, "basilicum": 4,
  "paprika": 5, "peper": 5,
  "tomaat": 6, "komkommer": 6, "augurk": 6, "courgette": 6, "pompoen": 6, "meloen": 6,
  "habanero": 5
};
const ZAADHOUDBAARHEID_STANDAARD = 4;

function zaadHoudbaarJaren(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, ZAADHOUDBAARHEID);
  return m ? m.waarde : ZAADHOUDBAARHEID_STANDAARD;
}

// Groeiduur: weken van zaai/plant tot eerste oogst (gemiddeld Nederlands klimaat,
// buiten; voor voorzaaiers telt de binnenzaai mee). Langste match wint.
const GROEIDUUR = {
  "winterradijs": 12, "rammenas": 10,
  "koolrabi": 10, "spruit": 26, "boerenkool": 28, "krulkool": 28, "palmkool": 28, "kool": 16,
  "sperziebon": 9, "tuinboon": 24,
  "winterpostelein": 10, "postelein": 8,
  "knoflook": 36, "aardappel": 14,
  "artisjok": 26, "lufa": 20, "luffa": 20, "augurk": 12,
  "radijs": 4, "veldsla": 12, "sla": 8, "andijvie": 11, "spinazie": 9, "snijbiet": 11, "aziatische salade": 5,
  "blauwe knoop": 60, "wilgenroosje": 56, "wilgenroos": 56, "beemdkroon": 52, "jalap": 22, "cosmos": 14, "zonnebloem": 14, "waterkers": 4, "bloemenmengeling": 10, "veldbloemen": 10,
  "lupine": 52, "dropplant": 20, "agastache": 20, "koningskaars": 56, "verbascum": 56,
  "citroenmelisse": 10, "physalis": 18, "tomatillo": 18, "schorsener": 18,
  "habanero": 28, "oost-indische kers": 10, "oostindische kers": 10,
  "wortel": 14, "biet": 12, "pastinaak": 26, "erwt": 11, "boon": 9, "bonen": 9,
  "mais": 12, "courgette": 12, "komkommer": 12, "pompoen": 18, "meloen": 16,
  "venkel": 12, "koriander": 10, "dille": 8, "peterselie": 10, "wortelpeterselie": 24, "basilicum": 10,
  "tomaat": 22, "paprika": 24, "peper": 24, "aubergine": 24,
  "tuinkers": 1, "ui": 26, "sjalot": 24, "prei": 26
};

function groeiduurWeken(naam) {
  const n = (naam || "").toLowerCase();
  const m = langsteMatch(n, GROEIDUUR);
  return m ? m.waarde : null;
}

// Bewaren van groenten: methodes en houdbaarheid.
const BEWAREN = [
  { naam: "Aardappel", methodes: [
    { manier: "Donker en koel bewaren", duur: "maanden", hoe: "7–10 °C, volledig donker (papierzak of kist), never in de koelkast (wordt zoet van smaak). Niet bewaren naast ui." },
    { manier: "In de grond laten", duur: "tot de vorst", hoe: "Ongerooide aardappelen blijven prima in de grond; oogst bij behov." }
  ]},
  { naam: "Ui en sjalot", methodes: [
    { manier: "Droog en luchtig", duur: "6–12 maanden", hoe: "Eerst 2 weken laten drogen met loof eraan, dan vlechten of in netjes. Droog, geventileerd, 5–15 °C." }
  ]},
  { naam: "Knoflook", methodes: [
    { manier: "Droog en donker", duur: "6–8 maanden", hoe: "Zelfde als ui: drogen met steel, dan vlechten of in mandje. Zetjes apart leggen voor het volgende seizoen." }
  ]},
  { naam: "Pompoen", methodes: [
    { manier: "Kamerkoel bewaren", duur: "3–6 maanden", hoe: "10–15 °C, droog, met 5 cm steel eraan. Niet op beton. Eerst narijpen op venster." }
  ]},
  { naam: "Tomaat", methodes: [
    { manier: "Nageel laten rijpen", duur: "weken", hoe: "Groene tomaten bij 15 °C op venster, tussenzit met banaan versnelt." },
    { manier: "Saus en invriezen", duur: "12 maanden", hoe: "Passata, soep of gestoofd invriezen in bakjes — de beste manier voor grote oogsten." },
    { manier: "Inleggen", duur: "12+ maanden", hoe: "Gesteriliseerde potten met tomaten, zout en citroenzuur of als chutney." }
  ]},
  { naam: "Wortel", methodes: [
    { manier: "In zand bewaren", duur: "4–6 maanden", hoe: "Kist met licht vochtig zand, wortels rechtop erin, koel en vorstvrij (kelder, garage)." },
    { manier: "In de grond laten", duur: "tot de vorst", hoe: "Bedekken met stro of vliesdoek; vorst maakt ze juist zoeter." }
  ]},
  { naam: "Rode biet", methodes: [
    { manier: "In zand", duur: "3–5 maanden", hoe: "Zoals wortel: in zandkist, loof 2 cm boven de biet laten." },
    { manier: "Koken en invriezen", duur: "12 maanden", hoe: "Koken, schillen, in stukken of plakken invriezen." },
    { manier: "Inleggen (zoetzuur)", duur: "12+ maanden", hoe: "Gekookte beten in azijn-kruidenbad; klassiek bij stamppot." }
  ]},
  { naam: "Koolsoorten", methodes: [
    { manier: "Ophangen", duur: "witte kool: maanden", hoe: "Witte en rode kool in koele schuur of kelder ophangen aan de stronk, 0–5 °C." },
    { manier: "Blancheren en invriezen", duur: "12 maanden", hoe: "Broccoli, bloemkool en spruitjes: 2–3 min. blancheren, koud afspoelen, invriezen." },
    { manier: "Fermenteren", duur: "12+ maanden", hoe: "Zuurkool van witte kool: schaven, 2% zout, stevig aandrukken, 3–6 weken fermenteren." }
  ]},
  { naam: "Courgette", methodes: [
    { manier: "Invriezen", duur: "10–12 maanden", hoe: "In stukken of geraspt (voor in soep/cake), eventueel eerst licht gestoofd." },
    { manier: "Inleggen", duur: "12 maanden", hoe: "Als pickles of in chutney — kleine exemplaren zijn hiervoor het best." }
  ]},
  { naam: "Artisjok", methodes: [
    { manier: "Verse bloemknoppen", duur: "1\u20132 weken", hoe: "Koele plek of koelkast, steel eraan. Niet wassen voor bewaren." },
    { manier: "Meerjarig in de grond", duur: "jaren", hoe: "Artisjok is vast: na de oogst terugsnoeien en in de winter mulchen met stro of blad. Elke 3\u20134 jaar scheuren en verjongen." },
    { manier: "Zaad bewaren", duur: "2\u20133 jaar", hoe: "Schermen laten uitbloeien en uitdrogen, zaad oogsten nadrogen \u2014 let op: kruist met kardoen en andere artisjokken in de buurt." }
  ]},
  { naam: "Lufa (spons)", methodes: [
    { manier: "Spons oogsten", duur: "seizoen", hoe: "Vrucht laten volgroeien tot de schil geel/bruin wordt en licht aanvoelt; bij nat najaar binnen nadrrogen. Jong oogsten kan ook: eten als courgette." },
    { manier: "Verwerken", duur: "jaren", hoe: "Schil afknakken, zaadjes eruit (bewaren voor volgend jaar!), goed uitspoelen — evt. even koken of in azijnwater om resten los te weken — en volledig laten drogen." },
    { manier: "In gebruik", duur: "weken tot maanden", hoe: "Tussen gebruik laten opdrogen, droog en luchtig bewaren. Fijngesneden stukken zijn ook goed in eigen zeepblokken." }
  ]},
  { naam: "Bonen (snij/stok)", methodes: [
    { manier: "Blancheren en invriezen", duur: "12 maanden", hoe: "2 min. blancheren, ijsbad, invriezen — behoudt kleur en bite." },
    { manier: "Inleggen als zure bonen", duur: "12+ maanden", hoe: "Klassiek inlegsel met azijn, mosterdzaad en dille." },
    { manier: "Drogen (droge boon)", duur: "jaarlijks", hoe: "Peulen laten indrogen aan de plant, bonen doppen en verder drogen." }
  ]},
  { naam: "Erwten", methodes: [
    { manier: "Direct invriezen", duur: "12 maanden", hoe: "Zo snel mogelijk na plukken blancheren (1 min.) en invriezen — suiker zet snel om naar zetmeel." }
  ]},
  { naam: "Paprika en peper", methodes: [
    { manier: "Invriezen", duur: "10–12 maanden", hoe: "In reepjes of heel invriezen — na ontdooien wat zachter, prima voor sauzen." },
    { manier: "Drogen (pepers)", duur: "jaarlijks", hoe: "Pepers aan een draad ophangen op warme droge plek, of in de oven op 50 °C." }
  ]},
  { naam: "Prei", methodes: [
    { manier: "In de grond laten", duur: "door de winter", hoe: "Prei is vorstbestendig; oogst naar behoefte. Bij strenge vorst afdekken met vliesdoek." },
    { manier: "Invriezen", duur: "10 maanden", hoe: "In ringen snijden, licht blancheren, invriezen — ideaal voor soep." }
  ]},
  { naam: "Spinazie en snijbiet", methodes: [
    { manier: "Blancheren en invriezen", duur: "12 maanden", hoe: "30–60 sec. blancheren, goed uitpersen, in porties invriezen." }
  ]},
  { naam: "Sla en radijs", methodes: [
    { manier: "Niet lang bewaarbaar", duur: "dagen", hoe: "Sla oogst je per behoefte. Radijs: 1–2 weken in de koelkast in een zakje met wat vocht." }
  ]},
  { naam: "Kruiden (basilicum, peterselie, dille...)", methodes: [
    { manier: "Invriezen in olie", duur: "6–12 maanden", hoe: "Fijnhakken, in ijsblokjesvorm met olijfolie — klaar voor in de pan." },
    { manier: "Drogen", duur: "12 maanden", hoe: "Omgekeerd ophangen op donkere, droge plek; tijm, oregano en salie drogen het best." }
  ]},
  { naam: "Aardbei en klein fruit", methodes: [
    { manier: "Invriezen op tray", duur: "10–12 maanden", hoe: "Eerst los invriezen op een bord, dan overdoen in zak — geen klont." },
    { manier: "Jam en siroop", duur: "12+ maanden", hoe: "Klassieke jam met geleimiddel, of siroop voor in limonade." }
  ]}
];
