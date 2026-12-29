// Moestuin-app: alle logica. Data wordt lokaal op het apparaat bewaard (localStorage).

const OPSLAGSLEUTEL = "moestuin-data-v1";

const legeData = () => ({ perken: [], gewassen: [], taken: [], logboek: [], oogsten: [], compost: [], zaden: [], hittegolf: false, momentGedaan: {} });

let data = laagData();

function laagData() {
  try {
    const ruw = localStorage.getItem(OPSLAGSLEUTEL);
    if (!ruw) return legeData();
    const parsed = JSON.parse(ruw);
    return Object.assign(legeData(), parsed);
  } catch {
    return legeData();
  }
}

function bewaar() {
  try {
    localStorage.setItem(OPSLAGSLEUTEL, JSON.stringify(data));
  } catch {
    toast("Opslag vol — verwijder enkele foto's of maak een back-up");
  }
}

function leesAfbeelding(bestand, maxZijde = 600) {
  return new Promise((oplossing, afwijzing) => {
    if (!bestand) return oplossing(null);
    const lezer = new FileReader();
    lezer.onload = () => {
      const img = new Image();
      img.onload = () => {
        const schaal = Math.min(1, maxZijde / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * schaal);
        canvas.height = Math.round(img.height * schaal);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        oplossing(canvas.toDataURL("image/jpeg", 0.65));
      };
      img.onerror = () => afwijzing(new Error("kon afbeelding niet lezen"));
      img.src = lezer.result;
    };
    lezer.onerror = () => afwijzing(lezer.error);
    lezer.readAsDataURL(bestand);
  });
}

// eerste gekozen bestand: camera-opname wint, anders galerij-keuze
function gekozenFoto(...ids) {
  for (const id of ids) {
    const el = document.getElementById(id);
    if (el && el.files && el.files[0]) return el.files[0];
  }
  return null;
}

// ---------- Foto's: IndexedDB ----------
// Foto's leven in IndexedDB (veel ruimte, geen 5 MB-limiet); in de data staat
// alleen een verwijzing ("f:..."). Bij opstarten worden ze in de cache geladen.
let fotoCache = {};

function openFotoDb() {
  return new Promise((oplossing, afwijzing) => {
    if (!window.indexedDB) return afwijzing(new Error("geen IndexedDB"));
    const verzoek = indexedDB.open("moestuin-fotos", 1);
    verzoek.onupgradeneeded = () => verzoek.result.createObjectStore("fotos");
    verzoek.onsuccess = () => oplossing(verzoek.result);
    verzoek.onerror = () => afwijzing(verzoek.error);
  });
}

function fotoActie(modus, sleutel, waarde) {
  return openFotoDb().then(db => new Promise((oplossing, afwijzing) => {
    const store = db.transaction("fotos", modus).objectStore("fotos");
    let r;
    if (modus === "readonly") r = store.get(sleutel);
    else if (waarde === undefined) r = store.delete(sleutel);
    else r = store.put(waarde, sleutel);
    r.onsuccess = () => oplossing(r.result);
    r.onerror = () => afwijzing(r.error);
  }));
}

async function slaFotoOp(dataUrl) {
  if (!dataUrl) return null;
  const sleutel = "f:" + uid();
  fotoCache[sleutel] = dataUrl;
  try { await fotoActie("readwrite", sleutel, dataUrl); } catch {}
  return sleutel;
}

function fotoWeergave(ref) {
  if (!ref) return null;
  if (ref.startsWith("data:image")) return ref; // oude data of inline back-up
  return fotoCache[ref] || null;
}

async function laadFotos() {
  try {
    const db = await openFotoDb();
    await new Promise((oplossing, afwijzing) => {
      const r = db.transaction("fotos", "readonly").objectStore("fotos").openCursor();
      r.onsuccess = () => {
        const c = r.result;
        if (c) { fotoCache[c.key] = c.value; c.continue(); } else oplossing();
      };
      r.onerror = () => afwijzing(r.error);
    });
  } catch {}
}

// bestaande data-URL's verhuizen naar IndexedDB + foto's zonder verwijzing opruimen
async function migreerFotos() {
  const urlNaarSleutel = {};
  const verwerk = async v => {
    if (typeof v !== "string" || !v.startsWith("data:image")) return v;
    if (!urlNaarSleutel[v]) urlNaarSleutel[v] = await slaFotoOp(v);
    return urlNaarSleutel[v];
  };
  for (const g of data.gewassen) {
    g.fotoVoor = await verwerk(g.fotoVoor);
    g.fotoAchter = await verwerk(g.fotoAchter);
  }
  for (const l of data.logboek) l.foto = await verwerk(l.foto);
  for (const z of data.zaden) z.foto = await verwerk(z.foto);
  const gebruikt = new Set();
  data.gewassen.forEach(g => { if (g.fotoVoor) gebruikt.add(g.fotoVoor); if (g.fotoAchter) gebruikt.add(g.fotoAchter); });
  data.logboek.forEach(l => { if (l.foto) gebruikt.add(l.foto); });
  data.zaden.forEach(z => { if (z.foto) gebruikt.add(z.foto); });
  for (const k of Object.keys(fotoCache)) {
    if (!gebruikt.has(k)) {
      delete fotoCache[k];
      try { await fotoActie("readwrite", k, undefined); } catch {}
    }
  }
  bewaar();
}

// back-up: verwijzingen terug vervangen door de echte foto's, zodat het bestand alles bevat
function dataMetInlineFotos() {
  const kopie = JSON.parse(JSON.stringify(data));
  const inline = v => (typeof v === "string" && v.startsWith("f:") && fotoCache[v]) ? fotoCache[v] : v;
  kopie.gewassen.forEach(g => { g.fotoVoor = inline(g.fotoVoor); g.fotoAchter = inline(g.fotoAchter); });
  kopie.logboek.forEach(l => { l.foto = inline(l.foto); });
  kopie.zaden.forEach(z => { z.foto = inline(z.foto); });
  return kopie;
}

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- datum helpers ----------
function vandaagISO() {
  return new Date().toISOString().slice(0, 10);
}

function dagenVerschil(iso) {
  const nu = new Date(vandaagISO() + "T00:00:00");
  const dan = new Date(iso + "T00:00:00");
  return Math.round((dan - nu) / 86400000);
}

function mooieDatum(iso) {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  return d.toLocaleDateString("nl-NL", { day: "numeric", month: "short" });
}

function mooieDatumJaar(iso) {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  const tekst = mooieDatum(iso);
  return d.getFullYear() === new Date().getFullYear() ? tekst : tekst + " " + d.getFullYear();
}

function escape(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[c]);
}

// ---------- toast ----------
let toastTimer = null;
function toast(tekst) {
  const el = document.getElementById("toast");
  el.textContent = tekst;
  el.classList.add("zichtbaar");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("zichtbaar"), 2200);
}

// ---------- modal ----------
function openModal(titel, formHtml, bijOpslaan) {
  const modal = document.getElementById("modal");
  modal.innerHTML = `
    <div class="modal-inhoud">
      <h2>${escape(titel)}</h2>
      <form id="modal-form">${formHtml}
        <div class="modal-knoppen">
          <button type="button" class="knop secundair" id="modal-annuleer">Annuleren</button>
          <button type="submit" class="knop">Opslaan</button>
        </div>
      </form>
    </div>`;
  modal.showModal();
  document.getElementById("modal-annuleer").onclick = () => modal.close();
  document.getElementById("modal-form").onsubmit = e => {
    e.preventDefault();
    const waarden = {};
    new FormData(e.target).forEach((v, k) => { waarden[k] = v; });
    const resultaat = bijOpslaan(waarden);
    if (resultaat && resultaat.then) resultaat.then(() => modal.close());
    else modal.close();
  };
}

function toonInfo(titel, html) {
  const modal = document.getElementById("modal");
  modal.innerHTML = `
    <div class="modal-inhoud">
      <h2>${escape(titel)}</h2>
      ${html}
      <div class="modal-knoppen">
        <button type="button" class="knop" id="modal-sluit">Sluiten</button>
      </div>
    </div>`;
  modal.showModal();
  document.getElementById("modal-sluit").onclick = () => modal.close();
}

function bevestig(tekst, bijJa) {
  const modal = document.getElementById("modal");
  modal.innerHTML = `
    <div class="modal-inhoud">
      <p style="margin-bottom:14px">${escape(tekst)}</p>
      <div class="modal-knoppen">
        <button class="knop secundair" id="modal-annuleer">Nee</button>
        <button class="knop gevaar" id="modal-ja">Ja, verwijderen</button>
      </div>
    </div>`;
  modal.showModal();
  document.getElementById("modal-annuleer").onclick = () => modal.close();
  document.getElementById("modal-ja").onclick = () => { modal.close(); bijJa(); };
}

// ---------- select opties ----------
function perkOpties(geselecteerd) {
  return data.perken
    .map(p => `<option value="${p.id}" ${p.id === geselecteerd ? "selected" : ""}>${escape(p.naam)}</option>`)
    .join("");
}

function gewasOpties(geselecteerd) {
  return data.gewassen
    .filter(g => !teeltAfgerond(g))
    .map(g => `<option value="${g.id}" ${g.id === geselecteerd ? "selected" : ""}>${escape(g.naam + (g.ras ? " (" + g.ras + ")" : ""))}</option>`)
    .join("");
}

// ---------- weer (Open-Meteo, gratis, zonder sleutel) ----------
const LOCATIE_SLEUTEL = "moestuin-locatie";
const WEER_SLEUTEL = "moestuin-weer-cache-v2";
const STANDAARD_LOCATIE = { lat: 52.2711, lon: 4.6503 };
let weerInfo = null;

function leesLocatie() {
  try { return JSON.parse(localStorage.getItem(LOCATIE_SLEUTEL)) || STANDAARD_LOCATIE; }
  catch { return STANDAARD_LOCATIE; }
}

function haalWeer(geforceerd = false) {
  const locatie = leesLocatie();
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(WEER_SLEUTEL)); } catch {}
  const vers = cache && cache.lat === locatie.lat && cache.lon === locatie.lon &&
    Date.now() - cache.opgehaald < 60 * 60 * 1000;
  if (vers && !geforceerd) { weerInfo = cache; return Promise.resolve(cache); }
  const url = "https://api.open-meteo.com/v1/forecast?latitude=" + locatie.lat +
    "&longitude=" + locatie.lon + "&daily=precipitation_sum,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=4";
  return fetch(url).then(r => r.json()).then(j => {
    const tijd = (j.daily && j.daily.time) || [];
    const neerslag = (j.daily && j.daily.precipitation_sum) || [];
    const tempMax = (j.daily && j.daily.temperature_2m_max) || [];
    const tempMin = (j.daily && j.daily.temperature_2m_min) || [];
    const nieuw = { lat: locatie.lat, lon: locatie.lon, opgehaald: Date.now(),
      dagen: tijd.map((d, i) => ({ datum: d, regenMm: neerslag[i] || 0,
        tempMax: tempMax[i], tempMin: tempMin[i] })) };
    localStorage.setItem(WEER_SLEUTEL, JSON.stringify(nieuw));
    weerInfo = nieuw;
    return nieuw;
  }).catch(() => { weerInfo = weerInfo || cache || null; return weerInfo; });
}

let laatsteWeerPoging = 0;

function misschienWeerVerversen() {
  const locatie = leesLocatie();
  let cache = null;
  try { cache = JSON.parse(localStorage.getItem(WEER_SLEUTEL)); } catch {}
  const geldig = cache && cache.lat === locatie.lat && cache.lon === locatie.lon;
  const vers = geldig && Date.now() - cache.opgehaald < 60 * 60 * 1000;
  if (vers) {
    if (!weerInfo) { weerInfo = cache; render(); }
    else weerInfo = cache;
    return;
  }
  if (Date.now() - laatsteWeerPoging < 10 * 60 * 1000) {
    if (!weerInfo && geldig) { weerInfo = cache; render(); }
    return;
  }
  laatsteWeerPoging = Date.now();
  haalWeer().then(w => { if (w) render(); });
}

function regenMmOp(iso) {
  if (!weerInfo || !weerInfo.dagen) return null;
  const dag = weerInfo.dagen.find(d => d.datum === iso);
  if (dag) return dag.regenMm;
  const verschild = dagenVerschil(iso);
  if (verschild >= 0 && verschild < weerInfo.dagen.length) return weerInfo.dagen[verschild].regenMm;
  return null;
}

function isoOverDagen(n) {
  return new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
}

function tempOp(iso) {
  if (!weerInfo || !weerInfo.dagen) return null;
  let dag = weerInfo.dagen.find(d => d.datum === iso);
  if (!dag) {
    const verschild = dagenVerschil(iso);
    dag = verschild >= 0 && verschild < weerInfo.dagen.length ? weerInfo.dagen[verschild] : null;
  }
  if (!dag || typeof dag.tempMax !== "number") return null;
  return { max: dag.tempMax, min: dag.tempMin };
}

function perkSoort(perkId) {
  const p = data.perken.find(x => x.id === perkId);
  if (!p) return "buiten";
  return p.soort || (p.naam.toLowerCase().includes("kas") ? "kas" : "buiten");
}

// ============================================================
// VIEWS
// ============================================================
const views = {};

// ---------- START ----------
views.start = function () {
  const vandaag = vandaagISO();
  const taken = data.taken.slice().sort((a, b) => a.volgendeDatum.localeCompare(b.volgendeDatum));
  const achterstall = taken.filter(t => t.volgendeDatum < vandaag);
  const vandaagMorgen = taken.filter(t => t.volgendeDatum === vandaag);
  const actieveGewassen = data.gewassen.filter(g => !teeltAfgerond(g)).length;
  const maand = new Date().getMonth() + 1;
  const schema = ZAAISCHEMA[maand];

  const taakRij = t => {
    const cls = t.volgendeDatum < vandaag ? "achterstall" : t.volgendeDatum === vandaag ? "vandaag" : "";
    const verschild = dagenVerschil(t.volgendeDatum);
    const label = verschild < 0 ? `${-verschild} d. te laat` : verschild === 0 ? "vandaag" : `over ${verschild} d.`;
    const badge = verschild < 0 ? '<span class="badge rood">te laat</span>'
      : verschild === 0 ? '<span class="badge oranje">vandaag</span>' : "";
    const regen = t.watertaak && perkSoort(t.perkId) !== "kas" ? regenMmOp(t.volgendeDatum) : null;
    const regenBadge = regen !== null && regen >= 1 ? '<span class="badge blauw">💧 regen</span>' : "";
    return `
      <div class="taak ${cls}">
        <input type="checkbox" data-afvink="${t.id}">
        <div class="info">
          <div class="naam">${escape(t.naam)}</div>
          <div class="meta">${escape(perkNaam(t.perkId))} · ${t.eenmalig ? "eenmalig" : "elke " + t.freqDagen + " d."} · volgende: ${mooieDatum(t.volgendeDatum)} · ${label}</div>
        </div>
        ${badge}${regenBadge}
      </div>`;
  };

  const mmVandaag = regenMmOp(vandaag);
  const mmMorgen = regenMmOp(isoOverDagen(1));
  const tVandaag = tempOp(vandaag);
  const tMorgen = tempOp(isoOverDagen(1));
  const fmtMm = mm => mm.toLocaleString("nl-NL", { maximumFractionDigits: 1 }) + " mm";
  let weerInhoud = "";
  if (mmVandaag !== null) {
    weerInhoud += `<div class="weer-regel">${
      mmVandaag >= 1 ? "💧 Vandaag " + fmtMm(mmVandaag) + " regen verwacht"
      : mmMorgen >= 1 ? "💧 Morgen " + fmtMm(mmMorgen) + " regen verwacht"
      : "☀️ Vandaag en morgen geen regen verwacht"}</div>`;
    const regenDagIso = mmVandaag >= 1 ? vandaag : mmMorgen >= 1 ? isoOverDagen(1) : null;
    const overslaan = regenDagIso
      ? taken.filter(t => t.watertaak && perkSoort(t.perkId) !== "kas" && t.volgendeDatum <= regenDagIso)
      : [];
    if (overslaan.length) {
      weerInhoud += `<div class="weer-tip">💡 ${overslaan.map(t => escape(t.naam)).join(", ")} kan waarschijnlijk overslaan${regenDagIso === isoOverDagen(1) ? " (morgen regen)" : ""}</div>`;
    }
  }
  if (tVandaag) {
    weerInhoud += `<div class="weer-regel">🌡️ Vandaag max ${Math.round(tVandaag.max)}° · min ${Math.round(tVandaag.min)}°</div>`;
    const vorst = tVandaag.min <= 0 ? tVandaag.min : (tMorgen && tMorgen.min <= 0 ? tMorgen.min : null);
    if (vorst !== null) {
      const vorstGraden = Math.round(Math.abs(vorst)) * Math.sign(vorst);
      weerInhoud += `<div class="weer-tip">❄️ Vorst verwacht (nacht ${vorstGraden}°) — gevoelige planten afdekken</div>`;
    }
  }
  const weerBron = weerInfo
    ? `<div class="weer-bron">Open-Meteo · opgehaald ${new Date(weerInfo.opgehaald).toLocaleTimeString("nl-NL", { hour: "numeric", minute: "2-digit" })}</div>`
    : "";
  const weerKaart = weerInhoud ? `
    <div class="kaart">
      <div class="sectie-kop"><h2>Weer</h2>
        <button class="knop klein secundair" data-zet-locatie>📍 Locatie</button></div>
      ${weerInhoud}${weerBron}
    </div>` : "";

  const trayGewassen = data.gewassen.filter(g => g.voorzaai && !teeltAfgerond(g));
  const trayKaart = trayGewassen.length ? `
    <div class="kaart">
      <div class="sectie-kop"><h2>🌱 In trays</h2>
        <button class="knop klein secundair" data-ga="gewassen">Alles bekijken</button></div>
      ${trayGewassen.map(g => {
        const d = g.uitplantDatum ? dagenVerschil(g.uitplantDatum) : null;
        const cls = d !== null && d < 0 ? "achterstall" : d !== null && d <= 3 ? "vandaag" : "";
        const label = d === null ? g.trayDatum ? "gezaaid " + mooieDatum(g.trayDatum) : "nog niet gezaaid"
          : d < 0 ? "uitplanten " + mooieDatum(g.uitplantDatum) + " · " + (-d) + " d. te laat"
          : d === 0 ? "vandaag uitplanten"
          : "uitplanten " + mooieDatum(g.uitplantDatum) + " · over " + d + " d.";
        return `<div class="taak ${cls}">
          <div class="info">
            <div class="naam">🌱 ${escape(g.naam)}${g.ras ? " (" + escape(g.ras) + ")" : ""}</div>
            <div class="meta">${label}</div>
          </div>
          ${d !== null && d <= 3 ? '<span class="badge oranje">uitplanten</span>' : ""}
        </div>`;
      }).join("")}
    </div>` : "";

  const waterTaken = data.taken.filter(t => t.naam === "Watergeven");
  // compact regel-kaartje; buiten het waterseizoen (apr–sept) alleen zichtbaar zolang hittegolf actief is
  const toonWater = waterTaken.length && (data.hittegolf || (maand >= 4 && maand <= 9));
  const waterKaart = toonWater ? `
    <div class="kaart" style="padding:10px 12px;">
      ${data.hittegolf ? `
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap;">
        <span style="font-weight:600;">☀️ Hittegolf actief — watertaken dagelijks</span>
        <button class="knop klein secundair" data-hittegolf>Terug naar normaal schema</button>
      </div>` : `
      <button class="knop klein ${tVandaag && tVandaag.max >= 25 ? "" : "secundair"}" data-hittegolf>☀️ ${tVandaag && tVandaag.max >= 25 ? "Verwacht vandaag " + Math.round(tVandaag.max) + "° — " : ""}Hittegolf? Alles dagelijks water</button>`}
      <p style="font-size:0.75rem; color:var(--grijs); margin:4px 0 0;">Richtlijn, geen wet — vertrouw je eigen oordeel: kijk naar je planten, de grond en het weer.</p>
    </div>` : "";

  const perkenOverzicht = data.perken.map(p => {
    const gewassen = data.gewassen.filter(g => g.perkId === p.id && !teeltAfgerond(g));
    return `<button class="perk-chip" data-ga="perken">
      <strong>${escape(p.naam)}</strong>
      <span>${gewassen.length ? gewassen.map(g => escape(g.naam)).join(", ") : "leeg"}</span>
    </button>`;
  }).join("");

  return `
    ${toonInstallHint()}
    <div class="tegels">
      <div class="tegel"><div class="getal">${achterstall.length}</div><div class="label">taken te laat</div></div>
      <div class="tegel"><div class="getal">${vandaagMorgen.length}</div><div class="label">taken vandaag</div></div>
      <div class="tegel"><div class="getal">${actieveGewassen}</div><div class="label">gewassen actief</div></div>
    </div>

    <div class="snelle-acties">
      <button class="knop groen" data-nieuw-taak>+ Taak</button>
      <button class="knop primair" data-nieuw-oogst>+ Oogst</button>
      <button class="knop secundair" data-nieuw-log>+ Notitie</button>
    </div>

    ${weerKaart}

    ${waterKaart}

    ${trayKaart}

    <div class="kaart">
      <div class="sectie-kop"><h2>Mijn perken</h2>
        <button class="knop klein secundair" data-ga="perken">Alles bekijken</button></div>
      ${perkenOverzicht || '<div class="leeg">Nog geen perken. Maak ze aan via het tabblad Perken.</div>'}
    </div>

    <div class="kaart">
      <h2>Nu in de tuin (${MAANDNAMEN[maand - 1]})</h2>
      <div class="kalender-groep"><span class="kop zaai">Zaaien</span>
        <ul>${schema.zaai.length ? schema.zaai.map(x => `<li>${x}</li>`).join("") : "<li>—</li>"}</ul></div>
      <div class="kalender-groep"><span class="kop oogst">Oogsten</span>
        <ul>${schema.oogst.length ? schema.oogst.map(x => `<li>${x}</li>`).join("") : "<li>—</li>"}</ul></div>
    </div>

    <div class="kaart">
      <div class="sectie-kop"><h2>Taken</h2>
        <button class="knop klein secundair" data-ga="taken">Alles bekijken</button></div>
      ${taken.length ? taken.slice(0, 6).map(taakRij).join("") : '<div class="leeg">Nog geen taken. Voeg ze toe via het tabblad Taken.</div>'}
    </div>`;
};

function toonInstallHint() {
  if (window.matchMedia("(display-mode: standalone)").matches || navigator.standalone) return "";
  return `<div class="install-hint">
    <strong>Tip:</strong> installeer deze app op je telefoon via het menu van je browser
    → <em>"Toevoegen aan startscherm"</em>. Daarna werkt hij ook offline.
  </div>`;
}

// ---------- PERKEN ----------
function oogstRegel(g) {
  const totaal = oogstTotaal(g.id);
  const telling = data.oogsten.filter(o => o.cropId === g.id).length;
  return `
    <div class="sub" style="margin-top:6px;"><strong>🍅 Oogst:</strong>
      ${totaal || "nog niets geregistreerd"}
      ${telling ? `<span style="color:var(--grijs);"> (${telling}× geoogst)</span>` : ""}</div>`;
}

function oogstFormulier(g) {
  const eenheden = ["stuks", "kg", "gram", "bossen", "kisten"]
    .map(e => `<option>${e}</option>`).join("");
  const gewasKeuze = g ? "" :
    `<label class="veld">Gewas<select name="gewasId" required>${data.gewassen.filter(x => !teeltAfgerond(x))
      .map(x => `<option value="${x.id}">${escape(x.naam)}${x.ras ? " (" + escape(x.ras) + ")" : ""}</option>`).join("")}</select></label>`;
  return `
    ${g ? `<p style="font-size:0.85rem; color:var(--grijs); margin-bottom:10px;">
      Registratie voor ${escape(g.naam)}${g.ras ? " (" + escape(g.ras) + ")" : ""} — elke oogst wordt bij het gewas opgeteld.</p>` : ""}
    ${gewasKeuze}
    <div class="form-rij">
      <label class="veld">Datum<input type="date" name="datum" required value="${vandaagISO()}"></label>
      <label class="veld">Hoeveelheid<input type="number" name="hoeveelheid" step="any" min="0" required placeholder="bijv. 1,5"></label>
      <label class="veld">Eenheid<select name="eenheid">${eenheden}</select></label>
    </div>
    <label class="veld">Opmerking (optioneel)<input name="opmerking" placeholder="bijv. eerste oogst, van perk 2"></label>`;
}

function oogstTotaal(gewasId) {
  const perEenheid = {};
  for (const o of data.oogsten) {
    if (o.cropId !== gewasId) continue;
    perEenheid[o.eenheid] = (perEenheid[o.eenheid] || 0) + (parseFloat(o.hoeveelheid) || 0);
  }
  const delen = Object.entries(perEenheid).map(([e, n]) =>
    n.toLocaleString("nl-NL", { maximumFractionDigits: 2 }) + " " + e
  );
  return delen.join(" · ");
}

function trayRegel(g) {
  if (!g.voorzaai) return "";
  const delen = [];
  if (g.trayDatum) delen.push("in trays sinds " + mooieDatum(g.trayDatum));
  if (g.uitplantDatum) {
    const d = dagenVerschil(g.uitplantDatum);
    const label = d < 0 ? "uitplanten " + mooieDatum(g.uitplantDatum) + " — " + (-d) + " d. te laat!"
      : d === 0 ? "vandaag uitplanten!"
      : "uitplanten " + mooieDatum(g.uitplantDatum) + " (over " + d + " d.)";
    delen.push(label);
  }
  return delen.length ? `<div class="sub tray-regel">🌱 ${escape(delen.join(" · "))}</div>` : "";
}

function fotoRij(g) {
  const fotos = [["voor", fotoWeergave(g.fotoVoor)], ["achter", fotoWeergave(g.fotoAchter)]].filter(f => f[1]);
  if (!fotos.length) return "";
  return `<div class="foto-rij">${fotos.map(([label, src]) =>
    `<figure class="foto-thumb" data-foto="${g.id}|${label}"><img src="${src}" alt="zadenzakje ${label}"><figcaption>${label}</figcaption></figure>`
  ).join("")}</div>`;
}

function perkNaam(perkId) {
  const p = data.perken.find(x => x.id === perkId);
  return p ? p.naam : "hele tuin";
}

function perkKleurTint(perkId) {
  const p = data.perken.find(x => x.id === perkId);
  return p && p.kleur ? `background:${p.kleur}1f;` : "";
}

views.perken = function () {
  const lijst = data.perken.map(p => {
    const gewassen = data.gewassen.filter(g => g.perkId === p.id && !teeltAfgerond(g));
    const waarschuwingen = vruchtwisselingsCheck(p.id);
    return `
      <div class="kaart">
        <div class="item">
          <div class="info">
            <div class="titel">${p.kleur ? `<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${p.kleur};border:1px solid var(--rand);vertical-align:middle;margin-right:6px;"></span>` : ""}${escape(p.naam)}</div>
            <div class="sub">${gewassen.length ? gewassen.map(g => escape(g.naam)).join(", ") : "leeg"}${p.breedte && p.lengte ? " · " + p.breedte + "×" + p.lengte + " cm" : ""}${p.opmerking ? " · " + escape(p.opmerking) : ""}</div>
          </div>
          <div class="acties">
            ${p.breedte && p.lengte ? `<button class="knop klein secundair" data-plan-perk="${p.id}">Plan</button>` : ""}
            <button class="knop klein secundair" data-bewerk-perk="${p.id}">Bewerk</button>
            <button class="knop klein gevaar" data-verwijder-perk="${p.id}">×</button>
          </div>
        </div>
        ${waarschuwingen.map(w => `<div class="waarschuwing">⚠️ ${escape(w)}</div>`).join("")}
        ${succesieTip(p.id)}
      </div>`;
  }).join("");

  return `
    <div class="sectie-kop"><h2>Mijn perken</h2>
      <button class="knop klein" data-nieuw-perk>+ Nieuw perk</button></div>
    ${lijst || '<div class="kaart"><div class="leeg">Nog geen perken. Begin met het aanmaken van je eerste perk (bijv. "Perk 1" of "Kas").</div></div>'}`;
};

function perkFormulier(perk) {
  perk = perk || {};
  const soort = perk.soort || (perk.naam && perk.naam.toLowerCase().includes("kas") ? "kas" : "buiten");
  return `
    <label class="veld">Naam<input name="naam" required value="${escape(perk.naam || "")}" placeholder="bijv. Perk 1"></label>
    <label class="veld">Soort<select name="soort">
      <option value="buiten" ${soort === "buiten" ? "selected" : ""}>Buiten (regen waarschuwingen aan)</option>
      <option value="kas" ${soort === "kas" ? "selected" : ""}>Kas / overkapping (geen regen-waarschuwingen)</option>
    </select></label>
    <div class="form-rij">
      <label class="veld">Breedte (cm)<input type="number" name="breedte" min="0" value="${perk.breedte || ""}" placeholder="bijv. 120"></label>
      <label class="veld">Lengte (cm)<input type="number" name="lengte" min="0" value="${perk.lengte || ""}" placeholder="bijv. 240"></label>
    </div>
    <label class="veld">Opmerking (optioneel)<input name="opmerking" value="${escape(perk.opmerking || "")}" placeholder="bijv. zandgrond, halfdag zon"></label>
    <label class="veld">Kleur (lichte tint op de gewaskaartjes van dit perk)<input type="color" name="kleur" value="${perk.kleur || "#e8f5e9"}"><small>Houd het licht en pastel — de app moet rustig ogen</small></label>`;
}

// vruchtwisseling: zelfde familie twee jaar achter elkaar op hetzelfde perk
function vruchtwisselingsCheck(perkId) {
  const waarschuwingen = [];
  const perJaar = {};
  for (const g of data.gewassen) {
    if (g.perkId !== perkId) continue;
    const jaar = g.jaar || new Date().getFullYear();
    (perJaar[jaar] = perJaar[jaar] || []).push(gewasFamilie(g.naam));
  }
  const jaren = Object.keys(perJaar).sort().reverse();
  for (let i = 0; i < jaren.length - 1; i++) {
    const dit = new Set(perJaar[jaren[i]]);
    const vorig = new Set(perJaar[jaren[i + 1]]);
    for (const fam of dit) {
      if (fam !== "overig" && vorig.has(fam)) {
        waarschuwingen.push(`${fam} stond hier ook in ${jaren[i + 1]} — kies volgend jaar een ander perk voor deze familie (vruchtwisseling).`);
      }
    }
  }
  return waarschuwingen;
}

// preventieve hint in het gewas-formulier: stond deze familie hier in het meest recente teeltjaar vóór dit jaar?
// (rode driehoek vóór het planten, niet pas erna) — uitzondering = het gewas zelf, zodat bewerken geen vals alarm geeft
function vruchtwisselingsWaarschuwing(perkId, naam, uitzonderingId) {
  if (!perkId || !naam) return null;
  const fam = gewasFamilie(naam);
  if (fam === "overig") return null;
  const huidig = new Date().getFullYear();
  const perJaar = {};
  for (const g of data.gewassen) {
    if (g.perkId !== perkId || g.id === uitzonderingId) continue;
    const j = g.jaar || huidig;
    (perJaar[j] = perJaar[j] || new Set()).add(gewasFamilie(g.naam));
  }
  const eerdereJaren = Object.keys(perJaar).map(Number).filter(j => j < huidig).sort((a, b) => b - a);
  if (!eerdereJaren.length) return null;
  const vorig = eerdereJaren[0];
  if (perJaar[vorig].has(fam)) return `⚠️ ${fam} stond hier ook in ${vorig} — kies voor de vruchtwisseling een ander perk.`;
  return null;
}

function vruchtHintVerversen() {
  const hint = document.getElementById("vrucht-hint");
  const perk = document.getElementById("gewas-perk");
  const naam = document.getElementById("gewas-naam");
  if (!hint || !perk || !naam) return;
  const tekst = vruchtwisselingsWaarschuwing(perk.value, naam.value, hint.dataset.gewasId || null);
  hint.innerHTML = tekst || "";
  hint.style.display = tekst ? "block" : "none";
}

// ± wanneer is dit gewas naar verwachting klaar? (zaai/plant + groeiduur)
// In de tray-fase (voorzaai, nog niet uitgeplant) is nog geen betrouwbare inschatting.
function verwachteOogstDatum(g) {
  if (!g || teeltAfgerond(g)) return null;
  if ((g.voorzaai || g.trayDatum) && !g.uitplantDatum) return null;
  const weken = groeiduurWeken(g.naam);
  const basis = g.zaaidatum || g.trayDatum || g.uitplantDatum;
  if (!weken || !basis) return null;
  const d = new Date(basis + "T00:00:00");
  d.setDate(d.getDate() + weken * 7);
  return d.toISOString().slice(0, 10);
}

// is deze teelt afgerond — geoogst (klaar) of mislukt?
function teeltAfgerond(g) {
  return !!g && (g.status === "klaar" || g.status === "mislukt");
}

// eerdere mislukte pogingen van hetzelfde gewas (wederzijdse substring, zoals in de zaadtrommel)
function misluktePogingen(naam) {
  const n = (naam || "").trim().toLowerCase();
  if (!n) return [];
  return data.gewassen.filter(x => x.status === "mislukt" && x.naam &&
    (x.naam.toLowerCase().includes(n) || n.includes(x.naam.toLowerCase())));
}

// staat dit gewas nog in de tray-fase (voorzaai, nog niet uitgeplant)?
function inTrayFase(g) {
  return !!(g && (g.voorzaai || g.trayDatum) && !g.uitplantDatum);
}

// groeit het gewas al echt? taken die bij de groei horen zijn zinloos zolang het nog
// alleen "gezaaid" is — behalve pootgroenten (aardappel), die groeien vanaf het poten
function groeiFase(gewas) {
  if (!gewas || inTrayFase(gewas) || teeltAfgerond(gewas)) return false;
  if ((gewas.naam || "").toLowerCase().includes("aardappel")) return true;
  return !!gewas.uitplantDatum || gewas.status === "groeit" || gewas.status === "oogsten";
}

// datum voor een eenmalige momenttaak (null = niet aanmaken)
function momentTaakDatum(gewas, moment) {
  if (moment.maand) {
    const nu = new Date();
    let d = new Date(nu.getFullYear(), moment.maand - 1, moment.dag);
    if (d < new Date(nu.getFullYear(), nu.getMonth(), nu.getDate())) {
      d = new Date(nu.getFullYear() + 1, moment.maand - 1, moment.dag);
    }
    return d.toISOString().slice(0, 10);
  }
  const basis = moment.vanafUitplant ? (gewas.uitplantDatum || gewas.zaaidatum) : (gewas.zaaidatum || gewas.uitplantDatum);
  if (!basis) return null;
  const d = new Date(basis + "T00:00:00");
  d.setDate(d.getDate() + (moment.wekenNaZaai || 0) * 7);
  const vandaag = new Date(vandaagISO() + "T00:00:00");
  return d < vandaag ? vandaagISO() : d.toISOString().slice(0, 10);
}

// taken die bij de groeivorm van het gewas horen: dieven-ronde + speciale taken uit de kennisbank
function maakSpecialeTaken(gewas) {
  if (!groeiFase(gewas)) return;
  const start = vandaagISO();
  // stamtomaat: wekelijkse dieven-ronde (struiktomaten krijgen deze taak niet)
  if (heeftDieven(gewas.naam, gewas.ras, gewas.type)) {
    const naam = "Dieven (stamtomaat)";
    const bestaatAl = data.taken.some(t =>
      t.naam === naam && (t.perkId || null) === (gewas.perkId || null));
    if (!bestaatAl) data.taken.push({
      id: uid(), naam, perkId: gewas.perkId,
      cropId: gewas.id, freqDagen: 7, volgendeDatum: start
    });
  }
  for (const spec of specialeTakenVoor(gewas.naam)) {
    if (spec.als === "schaal" && !heeftSchaal(gewas.naam, gewas.ras, gewas.type)) continue;
    for (const h of (spec.herhaal || [])) {
      const bestaatAl = data.taken.some(t =>
        t.naam === h.naam && (t.perkId || null) === (gewas.perkId || null));
      if (!bestaatAl) data.taken.push({
        id: uid(), naam: h.naam, perkId: gewas.perkId,
        cropId: gewas.id, freqDagen: h.freqDagen, volgendeDatum: start
      });
    }
    for (const m of (spec.moment || [])) {
      const datum = momentTaakDatum(gewas, m);
      if (!datum) continue;
      if ((data.momentGedaan || {})[gewas.id + "|" + m.naam]) continue;
      const bestaatAl = data.taken.some(t => t.naam === m.naam && (t.cropId || null) === (gewas.id || null));
      if (bestaatAl) continue;
      data.taken.push({
        id: uid(), naam: m.naam, perkId: gewas.perkId, cropId: gewas.id,
        freqDagen: 0, volgendeDatum: datum, eenmalig: true, moment: true, watertaak: false
      });
    }
  }
}

// watergeven/wieden/bemesten aanmaken — alleen als die naam+perk-combinatie er nog niet is
function maakStandaardTaken(gewas) {
  if (inTrayFase(gewas)) return;
  const start = vandaagISO();
  for (const s of TAAKSJABLONEN.slice(0, 3)) {
    const bestaande = data.taken.find(t =>
      t.naam === s.naam && (t.perkId || null) === (gewas.perkId || null));
    if (s.naam === "Watergeven") {
      // waterbehoefte uit de kennisbank; op een perk wint het dorstigste gewas
      const freq = data.hittegolf ? 1 : waterFreqDagen(gewas.naam);
      if (bestaande) {
        if (!data.hittegolf) bestaande.freqDagen = Math.min(bestaande.freqDagen, freq);
        continue;
      }
      data.taken.push({
        id: uid(), naam: s.naam, perkId: gewas.perkId,
        cropId: gewas.id, freqDagen: freq, volgendeDatum: start
      });
      continue;
    }
    if (bestaande) continue;
    data.taken.push({
      id: uid(), naam: s.naam, perkId: gewas.perkId,
      cropId: gewas.id, freqDagen: s.freqDagen, volgendeDatum: start
    });
  }
  maakSpecialeTaken(gewas);
}

// watertaak van een perk bijwerken: het dorstigste actieve gewas bepaalt de frequentie
function werkWaterTakenBij(perkId) {
  if (data.hittegolf) return;
  const taak = data.taken.find(t => t.naam === "Watergeven" && (t.perkId || null) === (perkId || null));
  if (!taak) return;
  const actief = data.gewassen.filter(g =>
    !teeltAfgerond(g) && !inTrayFase(g) && (g.perkId || null) === (perkId || null));
  taak.freqDagen = actief.length ? Math.min(...actief.map(g => waterFreqDagen(g.naam))) : 2;
}

// welke zaden uit de zaadtrommel zijn zaaibaar in de maand dat het perk vrijkomt?
function zaadKandidaten(vrijMaand) {
  return data.zaden.filter(z => {
    if ((z.hoeveelheid ?? 100) <= 0) return false;
    const zm = zaaiMaanden(z.soort);
    return zm && zm.buiten && zm.buiten.includes(vrijMaand);
  }).map(z => z.soort);
}

// eenmalige herinnering: 4 weken vóór de verwachte oogst de opvolger zaaien —
// met wat er écht in de zaadtrommel ligt
function regelOpvolgerTaak(g) {
  let taak = data.taken.find(t => t.cropId === g.id && t.eenmalig && !t.moment);
  const verwacht = verwachteOogstDatum(g);
  if (teeltAfgerond(g) || !verwacht) {
    if (taak) data.taken = data.taken.filter(t => t !== taak);
    data.taken = data.taken.filter(t => !(t.cropId === g.id && t.moment));
    return;
  }
  const start = new Date(verwacht + "T00:00:00");
  start.setDate(start.getDate() - 28);
  const datum = start.toISOString().slice(0, 10);
  if (datum <= vandaagISO()) {
    if (taak) data.taken = data.taken.filter(t => t !== taak);
    return;
  }
  const kandidaten = zaadKandidaten(new Date(verwacht + "T00:00:00").getMonth() + 1);
  const naam = kandidaten.length
    ? "🌾 Opvolger zaaien: " + kandidaten.slice(0, 2).join(" / ") + (kandidaten.length > 2 ? " (+" + (kandidaten.length - 2) + " meer)" : "")
    : "🌾 Opvolger zaaien voor " + g.naam;
  if (!taak) {
    data.taken.push({
      id: uid(), naam, perkId: g.perkId, cropId: g.id,
      freqDagen: 0, volgendeDatum: datum, eenmalig: true, watertaak: false
    });
  } else {
    taak.naam = naam;
    taak.perkId = g.perkId;
    taak.volgendeDatum = datum;
  }
}

// succesie: wat kan er nog op dit perk — nu (klaar) of straks (voorspeld)?
function succesieTip(perkId) {
  const jaar = new Date().getFullYear();
  const delen = [];
  const vrij = data.gewassen.filter(g => g.perkId === perkId && teeltAfgerond(g) && (g.jaar || jaar) === jaar);
  if (vrij.length) {
    const maand = new Date().getMonth() + 1;
    const schema = ZAAISCHEMA[maand];
    const mislukt = vrij.filter(g => g.status === "mislukt");
    const geoogst = vrij.filter(g => g.status === "klaar");
    if (mislukt.length) delen.push(`❌ ${mislukt.map(g => g.naam).join(", ")} ${mislukt.length === 1 ? "is mislukt" : "zijn mislukt"} — het perk is weer vrij.`);
    if (geoogst.length) delen.push(`✅ ${geoogst.map(g => g.naam).join(", ")} ${geoogst.length === 1 ? "is klaar" : "zijn klaar"}.`);
    delen.push("Hier kan nog iets nieuws in.");
    if (schema.zaai.length) {
      delen.push(`Nog te zaaien in ${MAANDNAMEN[maand - 1]}: ${schema.zaai.join(", ")}.`);
    }
    const zaadNu = data.zaden.filter(kanNuGezaaid).map(z => z.soort);
    if (zaadNu.length) {
      delen.push(`🌱 In je zaadtrommel klaar om nu te zaaien: ${zaadNu.join(", ")}.`);
    }
    if (!schema.zaai.length && !zaadNu.length) {
      delen.push(`Doorzaaien is in ${MAANDNAMEN[maand - 1]} lastig — denk alvast aan volgend voorjaar (vruchtwisseling!).`);
    }
    return `<div class="ok-melding" style="margin-top:8px;">${escape(delen.join(" "))}</div>`;
  }
  const bezet = data.gewassen.filter(g => g.perkId === perkId && !teeltAfgerond(g) && (g.jaar || jaar) === jaar);
  const verwacht = bezet.map(g => ({ naam: g.naam, datum: verwachteOogstDatum(g) })).filter(x => x.datum);
  if (verwacht.length) {
    const laatst = verwacht.reduce((a, b) => (a.datum > b.datum ? a : b));
    if (dagenVerschil(laatst.datum) >= 0 && dagenVerschil(laatst.datum) <= 180) {
      const vrijMaand = new Date(laatst.datum + "T00:00:00").getMonth() + 1;
      const schema = ZAAISCHEMA[vrijMaand];
      const lijst = [...schema.zaai, ...schema.plant];
      const zaadDan = zaadKandidaten(vrijMaand);
      delen.push(`🌾 ${verwacht.map(x => x.naam).join(", ")} ${verwacht.length === 1 ? "is naar verwachting klaar" : "zijn naar verwachting klaar"} rond ${mooieDatumJaar(laatst.datum)} — het perk komt dan vrij.`);
      if (zaadDan.length) {
        delen.push(`🌱 In je zaadtrommel om dan te zaaien: ${zaadDan.join(", ")}.`);
      } else if (lijst.length) {
        delen.push(`Vanaf dan te zaaien/planten in ${MAANDNAMEN[vrijMaand - 1]}: ${lijst.join(", ")}.`);
      }
      if (dagenVerschil(laatst.datum) > 30) {
        delen.push(`Wil je de opvolger voorzaaien in trays? Start dan ±4–6 weken vóór ${mooieDatumJaar(laatst.datum)}.`);
      }
    }
  }
  return delen.length ? `<div class="ok-melding" style="margin-top:8px;">${escape(delen.join(" "))}</div>` : "";
}

// ---------- GEWASSEN ----------
let openGewasId = null;

views.gewassen = function () {
  const actief = data.gewassen.filter(g => !teeltAfgerond(g));
  const afgerondAantal = data.gewassen.length - actief.length;
  const perkVolgorde = id => { const i = data.perken.findIndex(p => p.id === id); return i === -1 ? data.perken.length : i; };
  const lijst = actief.slice().sort((a, b) => perkVolgorde(a.perkId) - perkVolgorde(b.perkId) || a.naam.localeCompare(b.naam)).map((g, i, arr) => {
    const scheiding = i > 0 && perkVolgorde(arr[i - 1].perkId) !== perkVolgorde(g.perkId) ? `<div class="perk-scheiding"></div>` : "";
    const open = openGewasId === g.id;
    const familie = gewasFamilie(g.naam);
    const statusKleur = g.status === "mislukt" ? "rood" : g.status === "oogsten" ? "oranje" : "groen";
    const verwacht = verwachteOogstDatum(g);
    const pogingen = misluktePogingen(g.naam).filter(x => x.id !== g.id);
    const pogingJaren = [...new Set(pogingen.map(x => String(x.jaar || "?")))];
    const kop = `
      <div class="item" data-open-gewas="${g.id}" style="cursor:pointer;">
        <div class="info">
          <div class="titel">${escape(g.naam)}${g.ras ? ` <small>(${escape(g.ras)})</small>` : ""}</div>
          <div class="sub">${escape(perkNaam(g.perkId))}${verwacht ? " · 🧮 verwacht ± " + mooieDatumJaar(verwacht) : ""}${pogingJaren.length ? " · ⚠️ mislukt in " + escape(pogingJaren.join(", ")) : ""}</div>
        </div>
        <span class="badge ${statusKleur}">${escape(g.status)}</span>
      </div>`;
    if (!open) return scheiding + `<div class="kaart" style="${perkKleurTint(g.perkId)}padding:8px 12px;">${kop}</div>`;
    const comp = vindCompanions(g.naam);
    const compRegel = comp
      ? `<div class="sub" style="margin-top:6px;"><span style="color:var(--groen);">✓ goed bij:</span> ${comp.goed.map(escape).join(", ") || "—"}<br><span style="color:var(--rood);">✗ vermijd:</span> ${comp.slecht.map(escape).join(", ")}</div>`
      : "";
    return `${scheiding}
      <div class="kaart" style="${perkKleurTint(g.perkId)}">
        ${kop}
        <div class="sub" style="margin-top:4px;">${escape(familie)} · ${g.jaar || new Date().getFullYear()}
          ${g.zaaidatum ? " · gezaaid " + mooieDatum(g.zaaidatum) : ""}${g.oogstDatum ? " · oogst " + mooieDatum(g.oogstDatum) : ""}</div>
        ${pogingen.length ? `<div class="waarschuwing" style="margin-top:8px;">⚠️ Eerder mislukt: ${pogingen.map(x => escape(x.naam) + " " + (x.jaar || "") + (x.reden ? " — " + escape(x.reden) : "")).join(" · ")}</div>` : ""}
        ${compRegel}
        ${trayRegel(g)}
        ${fotoRij(g)}
        ${oogstRegel(g)}
        <div class="acties" style="justify-content:flex-end; display:flex; gap:6px;">
          <button class="knop klein secundair" data-oogst-gewas="${g.id}">+ Oogst</button>
          <button class="knop klein secundair" data-log-gewas="${g.id}">+ Log</button>
          <button class="knop klein secundair" data-bewerk-gewas="${g.id}">Bewerk</button>
          <button class="knop klein gevaar" data-verwijder-gewas="${g.id}">×</button>
        </div>
      </div>`;
  }).join("");

  const afgerond = data.gewassen.filter(teeltAfgerond);
  const afgerondKaart = afgerond.length
    ? `<div class="kaart">
        <h2>🗄 Afgeronde teelten</h2>
        <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:8px;">Deze staan niet meer in de tuin, maar hun oogsttotalen tellen mee in jaar-over-jaar.</p>
        ${afgerond.map(g => `
          <div class="item">
            <div class="info">
              <div class="titel">${escape(g.naam)}${g.ras ? ` <small>(${escape(g.ras)})</small>` : ""}</div>
              <div class="sub">${g.jaar || new Date().getFullYear()}${oogstTotaal(g.id) ? " · geoogst: " + oogstTotaal(g.id) : ""}${g.reden ? "<br>reden: " + escape(g.reden) : ""}</div>
            </div>
            <span class="badge ${g.status === "mislukt" ? "rood" : "groen"}">${escape(g.status)}</span>
            <button class="knop klein secundair" data-bewerk-gewas="${g.id}">Bewerk</button>
            <button class="knop klein gevaar" data-verwijder-gewas="${g.id}" title="teelt volledig verwijderen">×</button>
          </div>`).join("")}
      </div>`
    : "";
  return `
    <div class="sectie-kop"><h2>Gewassen</h2>
      <button class="knop klein" data-nieuw-gewas>+ Nieuw gewas</button></div>
    ${lijst || (afgerondAantal ? "" : '<div class="kaart"><div class="leeg">Nog geen gewassen. Voeg je eerste gewas toe!</div></div>')}
    ${afgerondKaart}
    ${oogstJaarOverJaarHtml()}`;
};

// jaar-over-jaar: oogsttotalen per jaar, met verschil t.o.v. het jaar ervoor
// totaal gewicht van alle oogsten (kg + gram opgeteld), per jaar
function oogstGewichtTotaal() {
  const perJaar = {};
  let totaalGram = 0, registraties = 0;
  for (const o of data.oogsten) {
    const g = data.gewassen.find(x => x.id === o.cropId);
    const jaar = (g && g.jaar) || new Date(o.datum || "").getFullYear() || new Date().getFullYear();
    const hoev = parseFloat(o.hoeveelheid) || 0;
    let gram = 0;
    if (o.eenheid === "kg") gram = hoev * 1000;
    else if (o.eenheid === "gram") gram = hoev;
    else continue;
    totaalGram += gram;
    registraties++;
    perJaar[jaar] = (perJaar[jaar] || 0) + gram;
  }
  return { totaalGram, registraties, perJaar };
}

function oogstGewichtKaart() {
  if (!data.oogsten.length) return "";
  const nl = n => n.toLocaleString("nl-NL", { maximumFractionDigits: 1 });
  const kg = g => g >= 1000 ? nl(g / 1000) + " kg" : nl(g) + " gram";
  const t = oogstGewichtTotaal();
  if (!t.totaalGram) {
    return `<div class="kaart">
      <h2>🧺 Oogsttotaal</h2>
      <p style="font-size:0.85rem; color:var(--grijs);">Nog geen gewicht geregistreerd — log je oogsten in kg of gram, dan telt de app alles voor je op.</p>
    </div>`;
  }
  const jaren = Object.keys(t.perJaar).sort().reverse()
    .map(jaar => `<div style="display:flex; justify-content:space-between; font-size:0.9rem; padding:3px 0;">
      <span>${jaar}</span><span style="font-weight:600;">${kg(t.perJaar[jaar])}</span>
    </div>`).join("");
  return `<div class="kaart">
    <h2>🧺 Oogsttotaal</h2>
    <p style="font-size:1.9rem; font-weight:700; margin:6px 0 2px;">${kg(t.totaalGram)}</p>
    <p style="font-size:0.85rem; color:var(--grijs);">geoogste groenten en fruit · ${t.registraties} registratie${t.registraties === 1 ? "" : "s"} in kg/gram</p>
    ${jaren}
  </div>`;
}

// seizoensexport: alle teelten met data, duur en opbrengst — één rij per gewas, te openen in Excel
function csvVeld(w) {
  const s = w === null || w === undefined ? "" : String(w);
  return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function csvDatum(iso) {
  if (!iso) return "";
  const d = iso.slice(0, 10).split("-");
  return d.length === 3 ? d[2] + "-" + d[1] + "-" + d[0] : "";
}

function dagenTussen(a, b) {
  if (!a || !b) return "";
  const d = (new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 86400000;
  return Number.isFinite(d) && d >= 0 ? String(Math.round(d)) : "";
}

function oogstjaarCsv() {
  const kop = ["Jaar", "Gewas", "Ras", "Status", "Perk", "Zaaidatum", "In trays", "Uitgeplant", "Oogst",
    "Dagen in trays", "Dagen zaai tot oogst", "Oogst totaal", "Reden mislukking", "Opmerking"];
  const rijen = data.gewassen.slice()
    .sort((a, b) => (a.jaar || 0) - (b.jaar || 0) || a.naam.localeCompare(b.naam))
    .map(g => {
      const basis = g.zaaidatum || g.trayDatum || g.uitplantDatum;
      return [
        g.jaar || "", g.naam, g.ras || "", g.status || "", perkNaam(g.perkId),
        csvDatum(g.zaaidatum), csvDatum(g.trayDatum), csvDatum(g.uitplantDatum), csvDatum(g.oogstDatum),
        dagenTussen(g.trayDatum, g.uitplantDatum), dagenTussen(basis, g.oogstDatum),
        oogstTotaal(g.id), g.reden || "", g.opmerking || ""
      ].map(csvVeld).join(";");
    });
  return "\ufeff" + kop.map(csvVeld).join(";") + "\n" + rijen.join("\n");
}

function oogstJaarOverJaarHtml() {
  if (!data.oogsten.length) return "";
  const ditJaar = new Date().getFullYear();
  const jaren = {};
  for (const o of data.oogsten) {
    const g = data.gewassen.find(x => x.id === o.cropId);
    if (!g) continue;
    const jaar = g.jaar || ditJaar;
    const sleutel = g.naam + (g.ras ? " (" + g.ras + ")" : "");
    const j = jaren[jaar] = jaren[jaar] || {};
    const e = j[sleutel] = j[sleutel] || { gram: 0, stuks: 0, ruw: {} };
    const hoev = parseFloat(o.hoeveelheid) || 0;
    if (o.eenheid === "kg") e.gram += hoev * 1000;
    else if (o.eenheid === "gram") e.gram += hoev;
    else e.stuks += hoev;
    e.ruw[o.eenheid] = (e.ruw[o.eenheid] || 0) + hoev;
  }
  const gesorteerd = Object.keys(jaren).sort().reverse();
  if (!gesorteerd.length) return "";
  const nl = n => n.toLocaleString("nl-NL", { maximumFractionDigits: 2 });
  const totaalTekst = e => {
    const delen = [];
    if (e.gram >= 1000) delen.push(nl(e.gram / 1000) + " kg");
    else if (e.gram > 0) delen.push(nl(e.gram) + " gram");
    if (e.stuks > 0) delen.push(nl(e.stuks) + " stuks");
    return delen.join(" · ") || "—";
  };
  const verschil = (nu, vorig, vorigJaarNaam) => {
    if (!vorig || vorig <= 0 || !nu) return "";
    const pct = Math.round((nu - vorig) / vorig * 100);
    if (pct === 0) return "";
    const omhoog = pct > 0;
    return ` <span style="color:var(--${omhoog ? "groen" : "rood"}); font-weight:600;">${omhoog ? "▲" : "▼"} ${omhoog ? "+" : "−"}${Math.abs(pct)}% t.o.v. ${vorigJaarNaam}</span>`;
  };
  const rijen = gesorteerd.map(jaar => {
    const e = jaren[jaar];
    const vorigJaarNaam = gesorteerd[gesorteerd.indexOf(jaar) + 1];
    const vorigJaar = vorigJaarNaam ? jaren[vorigJaarNaam] : null;
    const som = k => Object.values(e).reduce((s, x) => s + x[k], 0);
    const somVorig = vorigJaar
      ? { gram: Object.values(vorigJaar).reduce((s, x) => s + x.gram, 0), stuks: Object.values(vorigJaar).reduce((s, x) => s + x.stuks, 0) }
      : null;
    const nuTotaal = { gram: som("gram"), stuks: som("stuks") };
    const vergelijk = nuTotaal.gram > 0 || (somVorig && somVorig.gram > 0) ? "gram" : "stuks";
    const regels = Object.entries(e).map(([sleutel, x]) => {
      const vorig = vorigJaar && vorigJaar[sleutel];
      const d = vorig ? (vergelijk === "gram" ? verschil(x.gram, vorig.gram, vorigJaarNaam) : verschil(x.stuks, vorig.stuks, vorigJaarNaam)) : "";
      return `<div class="sub" style="margin-top:2px;">${escape(sleutel)}: ${totaalTekst(x)}${d}</div>`;
    }).join("");
    return `
      <h3 style="margin-top:14px;">${jaar}</h3>
      ${regels}
      <div class="sub" style="margin-top:6px; font-weight:600; color:var(--donker);">
        Totaal: ${totaalTekst(nuTotaal)}${somVorig ? (vergelijk === "gram" ? verschil(nuTotaal.gram, somVorig.gram, vorigJaarNaam) : verschil(nuTotaal.stuks, somVorig.stuks, vorigJaarNaam)) : ""}
      </div>`;
  }).join("");
  return `
    <div class="kaart" style="margin-top:16px;">
      <h2>📊 Jaar-over-jaar</h2>
      <p style="font-size:0.85rem; color:var(--grijs);">Je oogsttotalen per jaar — heb je het beter gedaan dan vorig jaar?</p>
      ${rijen}
    </div>`;
}

// soort-specifieke keuzevelden (stam/struik bij tomaat, hardneck/softneck bij knoflook)
// alleen zichtbaar — en verplicht — zodra de naam het woord bevat; werkt voor het
// gewas-formulier (voorvoegsel "") en het zakje-formulier (voorvoegsel "zaad-")
function typeVeldenZichtbaar(naamId, voorvoegsel) {
  const p = voorvoegsel || "";
  const n = ((document.getElementById(naamId) || {}).value || "").toLowerCase();
  for (const [woord, boxId, selId] of [
    ["tomaat", p + "tomaat-type-velden", p + "tomaat-type"],
    ["knoflook", p + "knoflook-type-velden", p + "knoflook-type"]
  ]) {
    const box = document.getElementById(boxId);
    const sel = document.getElementById(selId);
    if (!box || !sel) continue;
    const toon = n.includes(woord);
    box.style.display = toon ? "" : "none";
    sel.disabled = !toon;
  }
}

function gewasFormulier(gewas) {
  gewas = gewas || {};
  const statusOpties = ["gezaaid", "groeit", "oogsten", "klaar", "mislukt"]
    .map(s => `<option ${s === (gewas.status || "gezaaid") ? "selected" : ""}>${s}</option>`).join("");
  const naamRas = ((gewas.naam || "") + " " + (gewas.ras || "")).toLowerCase();
  const toonTomaat = ["stam", "struik"].includes(gewas.type) || naamRas.includes("tomaat");
  const toonKnoflook = ["hardneck", "softneck"].includes(gewas.type) || naamRas.includes("knoflook");
  const vruchtWaarschuwing = vruchtwisselingsWaarschuwing(gewas.perkId, gewas.naam, gewas.id);
  const trommel = data.zaden.filter(z => (z.hoeveelheid ?? 100) > 0)
    .sort((a, b) => a.soort.localeCompare(b.soort, "nl")
      || (a.ras || "").localeCompare(b.ras || "", "nl")
      || (b.verpakkingsdatum || "").localeCompare(a.verpakkingsdatum || ""));
  const trommelKeuze = gewas.id || !trommel.length ? "" : `
    <label class="veld">🫙 Uit de zaadtrommel (vult automatisch in)<select name="trommelKeuze"
      onchange="const z = data.zaden.find(x => x.id === this.value); if (z) { document.getElementById('gewas-naam').value = z.soort; document.getElementById('gewas-ras').value = z.ras || ''; const tt = document.getElementById('tomaat-type'); if (tt && z.type) tt.value = z.type; const kt = document.getElementById('knoflook-type'); if (kt && z.type) kt.value = z.type; typeVeldenZichtbaar('gewas-naam'); const img = document.getElementById('trommel-foto-preview'); if (img) { img.src = fotoWeergave(z.foto) || ''; img.style.display = fotoWeergave(z.foto) ? 'block' : 'none'; } } const g = document.getElementById('gewas-zaad-gebruik'); if (g) g.style.display = this.value ? '' : 'none'; vruchtHintVerversen();">
      <option value="">— zelf intypen —</option>
      ${trommel.map(z => `<option value="${z.id}">${escape(z.soort)}${z.ras ? " (" + escape(z.ras) + ")" : ""} · nog ±${z.hoeveelheid ?? 100}%</option>`).join("")}
    </select></label>
    <img id="trommel-foto-preview" class="form-foto" style="display:none;" alt="zakjefoto">
    <div id="gewas-zaad-gebruik" style="display:none;">
      <label class="veld">Hoeveel van het zakje heb je gebruikt?<select name="zaadGebruik">
        <option value="0">niets registreren</option>
        <option value="25">25%</option>
        <option value="50">50%</option>
        <option value="75">75%</option>
        <option value="100">100% — zakje is op</option>
      </select></label>
      <p style="font-size:0.85rem; color:var(--grijs);">Wordt meteen van het zakje afgetrokken; leeg zakje gaat naar het archief.</p>
    </div>`;
  return `
    ${trommelKeuze}
    <div id="mislukt-warn" class="waarschuwing" style="display:none;"></div>
    <label class="veld">Gewas<input name="naam" id="gewas-naam" required value="${escape(gewas.naam || "")}" placeholder="bijv. tomaat"
      oninput="typeVeldenZichtbaar('gewas-naam'); const w = document.getElementById('mislukt-warn'); if (!w) return; const n = (this.value || '').trim().toLowerCase(); if (!n) { w.style.display = 'none'; return; } const m = data.gewassen.filter(x => x.status === 'mislukt' && x.naam && (x.naam.toLowerCase().includes(n) || n.includes(x.naam.toLowerCase()))); w.innerHTML = m.map(x => '⚠️ ' + (x.jaar || '') + ': ' + escape(x.naam) + ' mislukt' + (x.reden ? ' — ' + escape(x.reden) : '')).join('<br>'); w.style.display = m.length ? 'block' : 'none'; vruchtHintVerversen();"></label>
    <label class="veld">Ras (optioneel)<input name="ras" id="gewas-ras" value="${escape(gewas.ras || "")}" placeholder="bijv. San Marzano"></label>
    <div id="tomaat-type-velden" style="display:${toonTomaat ? "" : "none"};">
      <label class="veld">🍅 Stam of struik?<select name="tomaatType" id="tomaat-type" required${toonTomaat ? "" : " disabled"}>
        <option value="">— kies —</option>
        <option value="stam"${gewas.type === "stam" ? " selected" : ""}>Stam — dieven eruit, tegen één paal</option>
        <option value="struik"${gewas.type === "struik" ? " selected" : ""}>Struik — doet z'n eigen ding, geen dieven</option>
      </select></label>
      <p style="font-size:0.75rem; color:var(--grijs); margin:4px 0 0;">Bepaalt of de app een wekelijkse dieven-taak geeft. Opslaan kan pas als je kiest.</p>
    </div>
    <div id="knoflook-type-velden" style="display:${toonKnoflook ? "" : "none"};">
      <label class="veld">🧄 Hardneck of softneck?<select name="knoflookType" id="knoflook-type" required${toonKnoflook ? "" : " disabled"}>
        <option value="">— kies —</option>
        <option value="hardneck"${gewas.type === "hardneck" ? " selected" : ""}>Hardneck — schiet bloemstel (schaal) dat eruit moet</option>
        <option value="softneck"${gewas.type === "softneck" ? " selected" : ""}>Softneck — geen schaal, goed te vlechten</option>
      </select></label>
      <p style="font-size:0.75rem; color:var(--grijs); margin:4px 0 0;">Bepaalt of de app in juni een schaal-taak geeft. Opslaan kan pas als je kiest.</p>
    </div>
    <div class="form-rij">
      <label class="veld">Zaaidatum<input type="date" name="zaaidatum" value="${escape(gewas.zaaidatum || "")}"></label>
      <label class="veld">Oogstdatum<input type="date" name="oogstDatum" value="${escape(gewas.oogstDatum || "")}"></label>
    </div>
    <label class="check-rij" style="font-weight:600;">
      <input type="checkbox" name="voorzaai" ${gewas.voorzaai || gewas.trayDatum ? "checked" : ""}
        onchange="const t = document.getElementById('tray-velden'); if (t) t.style.display = this.checked ? '' : 'none';">
      🌱 In trays gezaaid
    </label>
    <div id="tray-velden" ${gewas.voorzaai || gewas.trayDatum ? "" : 'style="display:none;"'}>
      <label class="veld">Uitplanten in bed — optioneel, vul in zodra je uitplant
        <input type="date" name="uitplantDatum" value="${escape(gewas.uitplantDatum || "")}">
      </label>
    </div>
    <label class="veld">Perk<select name="perkId" id="gewas-perk" onchange="vruchtHintVerversen()"><option value="">${gewas.voorzaai || gewas.trayDatum ? "— nog niet bekend (bij uitplanten kiezen) —" : "— geen —"}</option>${perkOpties(gewas.perkId)}</select></label>
    <p id="vrucht-hint" data-gewas-id="${gewas.id || ""}" style="display:${vruchtWaarschuwing ? "block" : "none"}; color:var(--rood); font-size:0.8rem; margin:4px 0 0;">${vruchtWaarschuwing || ""}</p>
    <label class="veld">Status<select name="status">${statusOpties}</select></label>
    <label class="veld">Reden van mislukking (optioneel)<input name="reden" value="${escape(gewas.reden || "")}" placeholder="bijv. te laat gezaaid, vergeten water geven, slakken"></label>
    <label class="veld">Opmerking<textarea name="opmerking">${escape(gewas.opmerking || "")}</textarea></label>
    <label class="veld">Foto zadenzakje — voorkant
      ${fotoWeergave(gewas.fotoVoor) ? `<img src="${fotoWeergave(gewas.fotoVoor)}" class="form-foto" alt="voorkant zadenzakje">` : ""}
      <span class="foto-keuze"><label>📷 Foto maken<input type="file" accept="image/*" capture="environment" id="foto-voor-camera" onchange="document.getElementById('foto-voor-bestand').value=''"></label><label>🖼️ Galerij<input type="file" accept="image/*" id="foto-voor-bestand" onchange="document.getElementById('foto-voor-camera').value=''"></label></span>
      ${gewas.fotoVoor ? `<span class="verwijder-check"><input type="checkbox" name="verwijderFotoVoor" style="width:auto"> huidige foto verwijderen</span>` : ""}
    </label>
    <label class="veld">Foto zadenzakje — achterkant
      ${fotoWeergave(gewas.fotoAchter) ? `<img src="${fotoWeergave(gewas.fotoAchter)}" class="form-foto" alt="achterkant zadenzakje">` : ""}
      <span class="foto-keuze"><label>📷 Foto maken<input type="file" accept="image/*" capture="environment" id="foto-achter-camera" onchange="document.getElementById('foto-achter-bestand').value=''"></label><label>🖼️ Galerij<input type="file" accept="image/*" id="foto-achter-bestand" onchange="document.getElementById('foto-achter-camera').value=''"></label></span>
      ${gewas.fotoAchter ? `<span class="verwijder-check"><input type="checkbox" name="verwijderFotoAchter" style="width:auto"> huidige foto verwijderen</span>` : ""}
    </label>
    ${gewas.id ? "" : `<label class="veld verwijder-check" style="font-weight:600;">
      <input type="checkbox" name="standaardTaken" checked style="width:auto">
      Standaardtaken aanmaken (watergeven, wieden, bemesten)
      <span style="display:block; font-size:0.75rem; font-weight:400; color:var(--grijs);">in de tray-fase komen deze pas bij uitplanten</span>
    </label>`}`;
}

// ---------- TAKEN ----------
views.taken = function () {
  const vandaag = vandaagISO();
  const lijst = data.taken.slice().sort((a, b) => a.volgendeDatum.localeCompare(b.volgendeDatum)).map(t => {
    const verschild = dagenVerschil(t.volgendeDatum);
    const cls = verschild < 0 ? "achterstall" : verschild === 0 ? "vandaag" : "";
    const badge = verschild < 0 ? '<span class="badge rood">te laat</span>'
      : verschild === 0 ? '<span class="badge oranje">vandaag</span>'
      : `<span class="badge groen">over ${verschild} d.</span>`;
    return `
      <div class="taak ${cls}">
        <input type="checkbox" data-afvink="${t.id}">
        <div class="info">
          <div class="naam">${escape(t.naam)}</div>
          <div class="meta">${escape(perkNaam(t.perkId))}${gewasNaam(t) ? " · " + escape(gewasNaam(t)) : ""} · ${t.eenmalig ? "eenmalig" : "elke " + t.freqDagen + " d."} · volgende: ${mooieDatum(t.volgendeDatum)}</div>
        </div>
        ${badge}
        <div class="acties">
          <button class="knop klein secundair" data-bewerk-taak="${t.id}">✎</button>
          <button class="knop klein gevaar" data-verwijder-taak="${t.id}">×</button>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="sectie-kop"><h2>Taken</h2>
      <button class="knop klein" data-nieuw-taak>+ Nieuwe taak</button></div>
    <div class="kaart">${lijst || '<div class="leeg">Nog geen taken.</div>'}</div>
    <div class="kaart">
      <h2>Snel toevoegen</h2>
      ${TAAKSJABLONEN.map((s, i) => `<button class="knop klein secundair" data-sjabloon="${i}" style="margin:0 6px 6px 0;">${s.naam}</button>`).join("")}
    </div>`;
};

function gewasNaam(taak) {
  const g = data.gewassen.find(x => x.id === taak.cropId);
  return g ? g.naam : "";
}

function taakFormulier(taak) {
  taak = taak || {};
  return `
    <label class="veld">Taak<input name="naam" required value="${escape(taak.naam || "")}" placeholder="bijv. Watergeven"></label>
    <label class="veld">Perk<select name="perkId"><option value="">— hele tuin —</option>${perkOpties(taak.perkId)}</select></label>
    <label class="veld">Gewas (optioneel)<select name="cropId"><option value="">— geen —</option>${gewasOpties(taak.cropId)}</select></label>
    <div class="form-rij">
      <label class="veld">Elke … dagen<input type="number" name="freqDagen" min="1" required value="${taak.freqDagen || 2}"></label>
      <label class="veld">Volgende keer<input type="date" name="volgendeDatum" required value="${escape(taak.volgendeDatum || vandaagISO())}"></label>
    </div>
    <label class="check-rij"><input type="checkbox" name="watertaak" ${taak.watertaak ? "checked" : ""}>
      💧 Watertaak (bijv. watergeven — app waarschuwt bij verwachte regen; niet in de kas)</label>
    <label class="check-rij"><input type="checkbox" name="eenmalig" ${taak.eenmalig ? "checked" : ""}>
      🌾 Eenmalige herinnering (verdwijnt na afvinken)</label>`;
}

// ---------- LOGBOEK ----------
views.logboek = function () {
  const lijst = data.logboek.slice().sort((a, b) => b.datum.localeCompare(a.datum)).map(l => {
    const gewas = data.gewassen.find(g => g.id === l.cropId);
    return `
      <div class="log-item">
        <div class="datum-klein">${mooieDatum(l.datum)}${gewas ? " · " + escape(gewas.naam) : ""}</div>
        <span class="type">${escape(l.type)}</span>${escape(l.tekst)}
        ${fotoWeergave(l.foto) ? `<figure class="foto-thumb" data-foto="log|${l.id}" style="margin-top:8px;"><img src="${fotoWeergave(l.foto)}" alt="logboekfoto"></figure>` : ""}
        <div style="text-align:right"><button class="knop klein gevaar" data-verwijder-log="${l.id}">×</button></div>
      </div>`;
  }).join("");

  return `
    <div class="sectie-kop"><h2>Groei-logboek</h2>
      <button class="knop klein" data-nieuw-log>+ Nieuwe notitie</button></div>
    <div class="kaart">${lijst || '<div class="leeg">Nog geen notities. Leg vast wanneer je zaait, wat kiemt en wat je oogst!</div>'}</div>`;
};

function logFormulier(log) {
  log = log || {};
  const types = ["zaai", "kieming", "uitplanten", "oogst", "plaag", "opmerking", "anders"]
    .map(t => `<option ${t === (log.type || "opmerking") ? "selected" : ""}>${t}</option>`).join("");
  return `
    <label class="veld">Gewas (optioneel)<select name="cropId"><option value="">— geen —</option>${gewasOpties(log.cropId)}</select></label>
    <div class="form-rij">
      <label class="veld">Datum<input type="date" name="datum" required value="${escape(log.datum || vandaagISO())}"></label>
      <label class="veld">Type<select name="type">${types}</select></label>
    </div>
    <label class="veld">Notitie<textarea name="tekst" required>${escape(log.tekst || "")}</textarea></label>
    <label class="veld">Foto (optioneel)
      ${fotoWeergave(log.foto) ? `<img src="${fotoWeergave(log.foto)}" class="form-foto" alt="logboekfoto">` : ""}
      <span class="foto-keuze"><label>📷 Foto maken<input type="file" accept="image/*" capture="environment" id="log-foto-camera" onchange="document.getElementById('log-foto-bestand').value=''"></label><label>🖼️ Galerij<input type="file" accept="image/*" id="log-foto-bestand" onchange="document.getElementById('log-foto-camera').value=''"></label></span>
      ${log.foto ? `<span class="verwijder-check"><input type="checkbox" name="verwijderFoto" style="width:auto"> huidige foto verwijderen</span>` : ""}
    </label>`;
}

// ---------- KALENDER ----------
let kalenderMaand = new Date().getMonth() + 1;

views.kalender = function () {
  const schema = ZAAISCHEMA[kalenderMaand];
  const groep = (label, cls, items) => `
    <div class="kalender-groep">
      <span class="kop ${cls}">${label}</span>
      <ul>${items.length ? items.map(x => `<li>${x}</li>`).join("") : "<li>—</li>"}</ul>
    </div>`;

  return `
    <div class="maand-navigatie">
      <button class="knop klein secundair" data-maand="-1">←</button>
      <h2>${MAANDNAMEN[kalenderMaand - 1]}</h2>
      <button class="knop klein secundair" data-maand="1">→</button>
    </div>
    <div class="kaart kalender-lijst">
      ${groep("Zaaien", "zaai", schema.zaai)}
      ${groep("Planten", "plant", schema.plant)}
      ${groep("Oogsten", "oogst", schema.oogst)}
    </div>
    <div class="kaart"><p style="font-size:0.82rem; color:var(--grijs); line-height:1.5;">
      Dit schema is gebaseerd op het gemiddelde Nederlandse klimaat. Pas in jouw regio of bij een kas
      kan alles een paar weken verschuiven.</p></div>`;
};

// ---------- PLANNER ----------
let plannerPerk = "";
let plannerGewas = "";
let plannerAfstand = 0;
let plannerVerspringend = false;
let plannerResultaat = null;

views.planner = function () {
  const perkenMetMaat = data.perken.filter(p => p.breedte && p.lengte);
  const datalist = Object.keys(PLANTAFSTAND)
    .map(k => `<option value="${escape(k)}">`).join("");

  let resultaatHtml = "";
  if (plannerResultaat) {
    const r = plannerResultaat;
    const suggesties = r.suggesties.map(s =>
      `<li><strong>${escape(s.naam)}</strong> (afstand ${s.af} cm) — ${s.n}× er tussen</li>`
    ).join("");
    resultaatHtml = `
      <div class="kaart">
        <h2>Resultaat</h2>
        <p style="font-size:0.9rem; margin-bottom:8px;">
          <strong>${escape(r.perk.naam)}</strong> (${r.perk.breedte} × ${r.perk.lengte} cm) met
          <strong>${escape(plannerGewas)}</strong> op ${r.afstand} cm afstand${r.verspringend ? " (verspringend)" : ""}:</p>
        <p style="font-size:1.05rem; margin-bottom:10px;">→ ${r.totaal} planten (${r.perRij} per rij × ${r.rijen} rijen)</p>
        ${r.svg}
        <p style="font-size:0.78rem; color:var(--grijs); margin-top:4px;">
          Raster = 10 cm · <span style="color:#2e7d32;">●</span> ${escape(plannerGewas)} ·
          <span style="color:#ef6c00;">●</span> tussenteelt</p>
        ${suggesties ? `<h3 style="margin-top:10px;">Tussenteelt (companion planting)</h3>
          <ul class="tussenteelt">${suggesties}</ul>
          <p style="font-size:0.78rem; color:var(--grijs); margin-top:6px;">
            Schatting op basis van de overgebleven oppervlakte; zet kleinere gewassen tussen de rijen of verspringend.</p>`
          : `<p style="font-size:0.85rem; color:var(--grijs); margin-top:6px;">Geen kleinere companion-gewassen bekend voor tussenteelt.</p>`}
      </div>`;
  }

  return `
    <div class="sectie-kop"><h2>Perk-planner</h2></div>
    <div class="kaart">
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:10px; line-height:1.5;">
        Bereken hoeveel planten er in een bed passen — en wat je als tussenteelt
        in de lege ruimte kwijt kunt (bijv. wortel en basilicum onder tomaten).
        Geef je bedden afmetingen via Perken → Bewerk.</p>
      ${perkenMetMaat.length ? `
      <label class="veld">Bed<select id="planner-perk">${perkenMetMaat.map(p =>
        `<option value="${p.id}" ${p.id === plannerPerk ? "selected" : ""}>${escape(p.naam)} (${p.breedte} × ${p.lengte} cm)</option>`
      ).join("")}</select></label>
      <label class="veld">Hoofdgewas<input id="planner-gewas" list="gewas-afstanden" value="${escape(plannerGewas)}" placeholder="bijv. tomaat">
        <datalist id="gewas-afstanden">${datalist}</datalist></label>
      <label class="veld">Plantafstand (cm) — optioneel aanpassen<input type="number" id="planner-afstand" min="5" value="${plannerAfstand || ""}" placeholder="standaard: ${plannerGewas ? plantAfstand(plannerGewas) : "per gewas"} cm"></label>
      <label class="veld verwijder-check" style="font-weight:600;">
        <input type="checkbox" id="planner-verspringend" ${plannerVerspringend ? "checked" : ""} style="width:auto">
        Verspringend (dambord) planten — past meer in
      </label>
      <button class="knop" data-plan>Berekenen</button>`
      : '<div class="leeg">Nog geen bedden met afmetingen. Ga naar Perken → Bewerk en vul breedte en lengte in cm in.</div>'}
    </div>
    ${resultaatHtml}`;
};

function berekenPlanner(perk, gewasNaam, afstandOverride, verspringend) {
  const afstand = afstandOverride > 0 ? afstandOverride : plantAfstand(gewasNaam);
  const rijAfstand = verspringend ? Math.round(afstand * 0.87) : afstand;
  const rijen = Math.max(1, Math.floor(perk.lengte / rijAfstand));
  const perRij = Math.max(1, Math.floor(perk.breedte / afstand));
  const perRijVerschoven = Math.max(0, Math.floor((perk.breedte - afstand / 2) / afstand));

  const posities = [];
  for (let r = 0; r < rijen; r++) {
    const y = (r + 0.5) * rijAfstand;
    const verschoven = verspringend && r % 2 === 1;
    const aantal = verschoven ? perRijVerschoven : perRij;
    for (let c = 0; c < aantal; c++) {
      posities.push({ x: afstand / 2 + c * afstand, y });
    }
  }
  const totaal = posities.length;

  const suggesties = [];
  const comp = vindCompanions(gewasNaam);
  if (comp) {
    const opp = perk.breedte * perk.lengte;
    const over = Math.max(0, opp - totaal * afstand * rijAfstand);
    for (const n of comp.goed) {
      const af = plantAfstand(n);
      if (af >= afstand) continue;
      const aantal = Math.floor(over / (af * af));
      if (aantal > 0) suggesties.push({ naam: n, af, n: aantal });
    }
    suggesties.sort((a, b) => b.n - a.n);
  }

  const svg = tekenBed(perk, posities, afstand, suggesties, gewasNaam);
  return { perk, afstand, perRij, rijen, totaal, suggesties, svg, verspringend };
}

function tekenBed(perk, posities, afstand, suggesties, gewasNaam) {
  const stap = perk.breedte > 500 || perk.lengte > 500 ? 25 : 10;
  let lijnen = "";
  for (let x = 0; x <= perk.breedte; x += stap) {
    lijnen += `<line x1="${x}" y1="0" x2="${x}" y2="${perk.lengte}" stroke="#dde5dd" stroke-width="1"/>`;
  }
  for (let y = 0; y <= perk.lengte; y += stap) {
    lijnen += `<line x1="0" y1="${y}" x2="${perk.breedte}" y2="${y}" stroke="#dde5dd" stroke-width="1"/>`;
  }

  const naamLetter = ((gewasNaam || "?")[0] || "?").toUpperCase();
  let planten = "";
  const straal = Math.max(6, afstand * 0.32);
  for (const p of posities) {
    planten += `<circle cx="${p.x}" cy="${p.y}" r="${straal}" fill="#2e7d32"/>`;
    if (afstand >= 30) {
      planten += `<text x="${p.x}" y="${p.y + straal * 0.35}" text-anchor="middle" font-size="${straal * 1.1}" fill="#fff" font-weight="bold">${naamLetter}</text>`;
    }
  }

  let tussenteelt = "";
  const invullen = suggesties.slice(0, 3).flatMap(s => Array(Math.min(s.n, 40)).fill(s));
  let idx = 0;
  for (const p of posities) {
    const mx = p.x + afstand / 2;
    if (mx >= perk.breedte - afstand / 4) continue;
    if (idx >= invullen.length) break;
    const s = invullen[idx++];
    const r2 = Math.max(3, s.af * 0.32);
    tussenteelt += `<circle cx="${mx}" cy="${p.y}" r="${r2}" fill="#ef6c00"/>`;
  }

  return `<svg class="bed-svg" viewBox="-2 -2 ${perk.breedte + 4} ${perk.lengte + 4}" preserveAspectRatio="xMidYMid meet">
    <rect x="0" y="0" width="${perk.breedte}" height="${perk.lengte}" fill="#fafcf8" stroke="#795548" stroke-width="3"/>
    ${lijnen}${planten}${tussenteelt}
  </svg>`;
}

// ---------- BEWAREN ----------
views.bewaren = function () {
  return `
    <div class="sectie-kop"><h2>Groenten bewaren</h2></div>
    <div class="kaart"><p style="font-size:0.85rem; color:var(--grijs); line-height:1.5;">
      Wat je niet meteen eet, kun je bewaren — vers, ingevroren, ingelegd, gedroogd of gefermenteerd.
      Per gewas hieronder de methodes en hoe lang ze meegaan.</p></div>
    ${BEWAREN.map(b => `
      <div class="kaart plaag">
        <h3>${escape(b.naam)}</h3>
        ${b.methodes.map(m => `<p style="margin-top:8px;"><strong>${escape(m.manier)}</strong>
          <span class="badge groen" style="margin-left:4px;">${escape(m.duur)}</span><br>
          <span style="font-size:0.85rem;">${escape(m.hoe)}</span></p>`).join("")}
      </div>`).join("")}`;
};

// ---------- ZAADTROMMEL ----------
function zaadTHT(z) {
  if (!z.verpakkingsdatum) return null;
  const d = new Date(z.verpakkingsdatum + "T00:00:00");
  d.setFullYear(d.getFullYear() + zaadHoudbaarJaren(z.soort));
  return d.toISOString().slice(0, 10);
}

function zaadStatus(z) {
  const tht = zaadTHT(z);
  if (!tht) return { klasse: "groen", tekst: "geen datum ingevuld" };
  const dagen = dagenVerschil(tht);
  if (dagen < 0) return { klasse: "rood", tekst: "verlopen — test de kiemkracht!" };
  if (dagen < 365) return { klasse: "oranje", tekst: "binnen " + dagen + " dagen aflopen (" + mooieDatumJaar(tht) + ")" };
  return { klasse: "groen", tekst: "houdbaar tot " + mooieDatumJaar(tht) };
}

// zaden als leesbare tekst — kopiëren of downloaden (bijv. voor een uitdraai of om te delen)
function zadenTekst() {
  const vol = z => (z.hoeveelheid ?? 100) > 0;
  const regel = z => {
    const delen = ["\uD83E\uDDF5 " + z.soort + (z.ras ? " — " + z.ras : "")];
    delen.push((z.bron === "eigen" ? "zelf geoogst " : "gekocht ") + mooieDatumJaar(z.verpakkingsdatum));
    const st = zaadStatus(z);
    if (st.klasse !== "geen") delen.push(st.tekst);
    if ((z.hoeveelheid ?? 100) < 100) delen.push("nog ±" + z.hoeveelheid + "%");
    const zaai = zaaiTekst(z);
    if (zaai) delen.push("zaaien: " + zaai);
    if (z.opmerking) delen.push(z.opmerking);
    return delen.join(" · ");
  };
  const nuZaai = data.zaden.filter(z => vol(z) && kanNuGezaaid(z))
    .sort((a, b) => a.soort.localeCompare(b.soort, "nl"));
  const rest = data.zaden.filter(z => vol(z) && !kanNuGezaaid(z))
    .sort((a, b) => volgendeZaaiOffset(a.soort) - volgendeZaaiOffset(b.soort) || a.soort.localeCompare(b.soort, "nl"));
  const leeg = data.zaden.filter(z => !vol(z))
    .sort((a, b) => a.soort.localeCompare(b.soort, "nl"));
  const blok = (titel, lijst, suffix) => !lijst.length ? "" :
    "\n" + titel + "\n" + lijst.map(z => regel(z) + suffix(z)).join("\n") + "\n";
  const leegTag = z => z.hoeveelheid === undefined || z.hoeveelheid === null ? "" : " (leeg)";
  return "ZADENLIJST — gemaakt " + mooieDatumJaar(vandaagISO()) +
    " (" + data.zaden.length + " zakjes)" + "\n" +
    blok("KAN NU GEZAID WORDEN (" + MAANDNAMEN[new Date().getMonth()] + ")", nuZaai, () => "") +
    blok("OVERIGE ZADEN", rest, () => "") +
    blok("LEGE ZAKJES (archief)", leeg, leegTag);
}

function zaadFormulier(z) {
  z = z || {};
  const eigen = z.bron === "eigen";
  const fotobronnen = data.zaden.filter(x => x.id !== z.id && x.foto);
  const fotoOpties = fotobronnen.map(x =>
    `<option value="${x.id}">${escape(x.soort)}${x.ras ? " (" + escape(x.ras) + ")" : ""}${(x.hoeveelheid ?? 100) <= 0 ? " (archief)" : ""} — verpakt ${mooieDatumJaar(x.verpakkingsdatum)}</option>`).join("");
  return `
    <label class="veld">Soort<input name="soort" id="zaad-soort" required value="${escape(z.soort || "")}" placeholder="bijv. wortel melange"
      oninput="typeVeldenZichtbaar('zaad-soort','zaad-')"></label>
    <label class="veld">Ras (optioneel)<input name="ras" value="${escape(z.ras || "")}" placeholder="bijv. Berlicum"></label>
    ${(() => { const naamRasZ = ((z.soort || "") + " " + (z.ras || "")).toLowerCase();
      const toon = ["stam", "struik"].includes(z.type) || naamRasZ.includes("tomaat");
      const toonKnof = ["hardneck", "softneck"].includes(z.type) || naamRasZ.includes("knoflook"); return `
    <div id="zaad-tomaat-type-velden" style="display:${toon ? "" : "none"};">
      <label class="veld">🍅 Stam of struik?<select name="tomaatType" id="zaad-tomaat-type" required${toon ? "" : " disabled"}>
        <option value="">— kies —</option>
        <option value="stam"${z.type === "stam" ? " selected" : ""}>Stam — dieven eruit, tegen één paal</option>
        <option value="struik"${z.type === "struik" ? " selected" : ""}>Struik — doet z'n eigen ding, geen dieven</option>
      </select></label>
      <p style="font-size:0.75rem; color:var(--grijs); margin:4px 0 0;">Wordt meegegeven aan het gewas als je uit de trommel zaait.</p>
    </div>
    <div id="zaad-knoflook-type-velden" style="display:${toonKnof ? "" : "none"};">
      <label class="veld">🧄 Hardneck of softneck?<select name="knoflookType" id="zaad-knoflook-type" required${toonKnof ? "" : " disabled"}>
        <option value="">— kies —</option>
        <option value="hardneck"${z.type === "hardneck" ? " selected" : ""}>Hardneck — schiet bloemstel (schaal) dat eruit moet</option>
        <option value="softneck"${z.type === "softneck" ? " selected" : ""}>Softneck — geen schaal, goed te vlechten</option>
      </select></label>
      <p style="font-size:0.75rem; color:var(--grijs); margin:4px 0 0;">Wordt meegegeven aan het gewas als je uit de trommel zaait.</p>
    </div>`; })()}
    <label class="veld">Herkomst<select name="bron">
      <option value="gekocht" ${!eigen ? "selected" : ""}>Gekocht</option>
      <option value="eigen" ${eigen ? "selected" : ""}>Zelf geoogst</option>
    </select></label>
    <label class="veld">${eigen ? "Oogstdatum" : "Verpakkingsdatum"}<input type="date" name="verpakkingsdatum" required value="${escape(z.verpakkingsdatum || vandaagISO())}"></label>
    <label class="veld">Inhoud van zakje (%)<input type="number" name="hoeveelheid" min="0" max="100" value="${z.hoeveelheid ?? 100}"></label>
    <label class="veld">Foto van zakje (optioneel)
      ${fotoWeergave(z.foto) ? `<img src="${fotoWeergave(z.foto)}" class="form-foto" alt="zakje ${escape(z.soort || "")}">` : ""}
      <span class="foto-keuze"><label>📷 Foto maken<input type="file" accept="image/*" capture="environment" id="zaad-foto-camera" onchange="document.getElementById('zaad-foto-bestand').value=''"></label><label>🖼️ Galerij<input type="file" accept="image/*" id="zaad-foto-bestand" onchange="document.getElementById('zaad-foto-camera').value=''"></label></span>
      ${z.foto ? `<span class="verwijder-check"><input type="checkbox" name="verwijderFoto" style="width:auto"> huidige foto verwijderen</span>` : ""}
    </label>
    ${fotobronnen.length ? `<label class="veld">Of neem de zakjefoto over van<select name="fotoVan">
      <option value="">— zelf een foto uploaden —</option>
      ${fotoOpties}
    </select></label>` : ""}
    <label class="veld">Opmerking (optioneel)<input name="opmerking" value="${escape(z.opmerking || "")}" placeholder="bijv. uit adventskalender"></label>
    <p style="font-size:0.85rem; color:var(--grijs);">De app rekent de houdbaarheid zelf uit per soort (ui ±1 jaar, koriander ±4 jaar, tomaat ±6 jaar…).</p>`;
}

// zakjes die bij een gewas horen (wederzijdse substring, zoals de kennisbank)
function zaadKandidatenVoorGewas(gewasNaam) {
  const b = (gewasNaam || "").toLowerCase();
  if (!b) return [];
  return data.zaden.filter(z => {
    const a = z.soort.toLowerCase();
    return (z.hoeveelheid ?? 100) > 0 && (a.includes(b) || b.includes(a));
  }).sort((a, b) => a.soort.localeCompare(b.soort, "nl")
    || (a.ras || "").localeCompare(b.ras || "", "nl")
    || (b.verpakkingsdatum || "").localeCompare(a.verpakkingsdatum || ""));
}

// pct van het zakje verbruiken; op = naar het archief
function zakjeGebruik(z, pct) {
  if (!z || !pct) return null;
  z.hoeveelheid = Math.max(0, (z.hoeveelheid ?? 100) - pct);
  return z.hoeveelheid > 0 ? "deel" : zakjeLeeg(z);
}

// leeg zakje naar het archief; staat er al een leeg zakje van dezelfde soort+ras, dan verdwijnt de kopie (foto gaat over)
function zakjeLeeg(z) {
  const dubbel = data.zaden.find(x => x.id !== z.id && (x.hoeveelheid ?? 100) <= 0
    && x.soort.toLowerCase() === z.soort.toLowerCase() && (x.ras || "").toLowerCase() === (z.ras || "").toLowerCase());
  if (dubbel) {
    if (!dubbel.foto && z.foto) dubbel.foto = z.foto;
    data.zaden = data.zaden.filter(x => x.id !== z.id);
    return "dubbel";
  }
  return "leeg";
}

function zaadGebruikFormulier(kandidaten) {
  return `
    ${kandidaten.length > 1 ? `<label class="veld">Welk zakje?<select name="zaadId">${kandidaten.map(z =>
      `<option value="${z.id}">${escape(z.soort)}${z.ras ? " (" + escape(z.ras) + ")" : ""} — nog ±${z.hoeveelheid ?? 100}%</option>`).join("")}</select></label>` : ""}
    <label class="veld">Hoeveel van het zakje heb je gebruikt?<select name="gebruikt">
      <option value="0">niets registreren</option>
      <option value="25">25%</option>
      <option value="50">50%</option>
      <option value="75">75%</option>
      <option value="100">100% — zakje is op</option>
    </select></label>
    <p style="font-size:0.85rem; color:var(--grijs);">Leeg zakje? Dan verdwijnt het automatisch uit de zaadtrommel.</p>`;
}

function kanNuGezaaid(z) {
  const maanden = alleZaaiMaanden(zaaiMaanden(z.soort));
  return !!maanden && maanden.includes(new Date().getMonth() + 1);
}

// hoeveel maanden tot de eerstvolgende zaaimaand (1 = volgende maand; 999 = niet in de kennisbank)
function volgendeZaaiOffset(soort) {
  const maanden = alleZaaiMaanden(zaaiMaanden(soort));
  if (!maanden) return 999;
  const nu = new Date().getMonth() + 1;
  for (let o = 1; o <= 12; o++) {
    if (maanden.includes(((nu - 1 + o) % 12) + 1)) return o;
  }
  return 999;
}

function zaadDetailHtml(z) {
  const info = zaaiInfo(z.soort);
  const familie = gewasFamilie(z.soort);
  const buren = vindCompanions(z.soort);
  const rij = (label, waarde) => `<p><strong>${label}:</strong> ${waarde}</p>`;
  return `
    <div style="font-size:0.9rem; line-height:1.6;">
      ${fotoWeergave(z.foto) ? `<img src="${fotoWeergave(z.foto)}" style="max-width:100%; border-radius:8px; margin-bottom:10px;" alt="zakje ${escape(z.soort)}">` : ""}
      ${rij("Gezin", familie.charAt(0).toUpperCase() + familie.slice(1))}
      ${z.ras ? rij("Ras", escape(z.ras)) : ""}
      ${z.type ? rij("Type", { stam: "Stamtomaat 🍅", struik: "Struiktomaat 🍅", hardneck: "Hardneck-knoflook 🧄", softneck: "Softneck-knoflook 🧄" }[z.type] || z.type) : ""}
      ${rij("Herkomst", z.bron === "eigen" ? "zelf geoogst" : "gekocht")}
      ${rij("Inhoud", "±" + (z.hoeveelheid ?? 100) + "% van het zakje")}
      ${rij("Zaaimaanden", zaaiTekst(z) ? escape(zaaiTekst(z)) : "<span style='color:var(--grijs)'>nog niet in de kennisbank</span>")}
      ${rij("Zaaidiepte", info.diepte === 0 ? "niet (of amper) afdekken — lichtkiemer" : info.diepte + " cm")}
      ${rij("Kiemtemperatuur", escape(info.kiem))}
      ${rij("Plantafstand", plantAfstand(z.soort) + " cm")}
      ${rij("Zaad houdbaar", "±" + zaadHoudbaarJaren(z.soort) + " jaar")}
      ${buren ? rij("Goede buren", buren.goed.length ? buren.goed.map(escape).join(", ") : "—") : ""}
      ${buren && buren.slecht.length ? rij("Vermijd", buren.slecht.map(escape).join(", ")) : ""}
    </div>
    <p style="font-size:0.8rem; color:var(--grijs); margin-top:10px;">Meer naslag in de tabs Buren, Bewaren en Kalender.</p>`;
}

function zaaiTekst(z) {
  const zm = zaaiMaanden(z.soort);
  if (!zm) return null;
  const AFKORTINGEN = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
  const afk = m => AFKORTINGEN[m - 1];
  const reeks = maanden => {
    if (!maanden || !maanden.length) return null;
    const reeksen = [];
    let start = maanden[0], vorige = maanden[0];
    for (const m of maanden.slice(1)) {
      if (m === vorige + 1) { vorige = m; continue; }
      reeksen.push(start === vorige ? afk(start) : afk(start) + "\u2013" + afk(vorige));
      start = m;
      vorige = m;
    }
    reeksen.push(start === vorige ? afk(start) : afk(start) + "\u2013" + afk(vorige));
    return reeksen.join(", ");
  };
  const delen = [];
  const kas = reeks(zm.kas);
  if (kas) delen.push("Onder glas: " + kas);
  const buiten = reeks(zm.buiten);
  if (buiten) delen.push("Buiten: " + buiten + (zm.direct ? " \u2014 direct zaaien, niet verplanten" : ""));
  else if (kas) delen.push("Buiten: niet \u2014 buiten zaaien komt hier te laat: voorzaaien onder glas en later uitplanten");
  return delen.length ? delen.join(" \u00b7 ") : null;
}

let zaadArchiefOpen = false;

views.zaadtrommel = function () {
  const vol = z => (z.hoeveelheid ?? 100) > 0;
  const nuZaai = data.zaden.filter(z => vol(z) && kanNuGezaaid(z))
    .sort((a, b) => a.soort.localeCompare(b.soort, "nl"));
  const rest = data.zaden.filter(z => vol(z) && !kanNuGezaaid(z))
    .sort((a, b) => volgendeZaaiOffset(a.soort) - volgendeZaaiOffset(b.soort) || a.soort.localeCompare(b.soort, "nl"));
  const perSoort = new Map();
  for (const z of data.zaden.filter(z => !vol(z))
    .sort((a, b) => a.soort.localeCompare(b.soort, "nl") || (a.verpakkingsdatum || "").localeCompare(b.verpakkingsdatum || ""))) {
    const k = (z.soort + "\u0000" + (z.ras || "")).toLowerCase();
    const bestaand = perSoort.get(k);
    if (!bestaand || (!bestaand.foto && z.foto)) perSoort.set(k, z);
  }
  const archief = [...perSoort.values()];
  const maandNaam = MAANDNAMEN[new Date().getMonth()];

  const kaart = z => {
    const s = zaadStatus(z);
    const zaai = zaaiTekst(z);
    return `
      <div class="kaart">
        <div class="item">
          <div class="info" data-zaad-info="${z.id}" style="cursor:pointer;">
            <div class="titel">🫙 ${escape(z.soort)}${z.ras ? ` <small>(${escape(z.ras)})</small>` : ""}</div>
            <div class="sub">${z.bron === "eigen" ? "geoogst" : "verpakt"} ${mooieDatumJaar(z.verpakkingsdatum)}${(z.hoeveelheid ?? 100) < 100 ? " · nog ±" + z.hoeveelheid + "% over" : ""}${z.opmerking ? " · " + escape(z.opmerking) : ""}</div>
            <span class="badge ${s.klasse}" style="margin-top:4px;">${escape(s.tekst)}</span>
            <div class="sub" style="margin-top:4px;">${zaai ? "🌱 zaaien: " + escape(zaai) : "<span style='color:var(--grijs)'>zaaitijd nog niet in de kennisbank</span>"}</div>
            ${fotoWeergave(z.foto) ? `<div class="foto-rij"><figure class="foto-thumb" data-foto="zaad|${z.id}|zakje"><img src="${fotoWeergave(z.foto)}" alt="zakje ${escape(z.soort)}"><figcaption>zakje</figcaption></figure></div>` : ""}
          </div>
          <div class="acties">
            <button class="knop klein" data-kopieer-zaad="${z.id}">+ Zakje</button>
            <button class="knop klein secundair" data-bewerk-zaad="${z.id}">Bewerk</button>
            <button class="knop klein gevaar" data-verwijder-zaad="${z.id}">×</button>
          </div>
        </div>
      </div>`;
  };
  const leegTekst = '<div class="kaart"><div class="leeg">Nog geen zaden in de trommel. Voeg je zakjes toe — de app houdt bij hoelang elk zaadje nog kiemkracht heeft en waarschuwt als het bijna verloopt.</div></div>';

  const archiefRij = z => `
    <div class="kaart" style="padding:8px 12px;">
      <div class="item">
        <div class="info" data-zaad-info="${z.id}" style="cursor:pointer;">
          <div class="titel">🧙 ${escape(z.soort)}${z.ras ? ` <small>(${escape(z.ras)})</small>` : ""}</div>
          <div class="sub">leeg${z.opmerking ? " · " + escape(z.opmerking) : ""}</div>
        </div>
        <div class="acties">
          <button class="knop klein" data-herstel-zaad="${z.id}">Opnieuw vullen</button>
          <button class="knop klein secundair" data-kopieer-zaad="${z.id}">+ Zakje</button>
          <button class="knop klein gevaar" data-verwijder-zaad="${z.id}">×</button>
        </div>
      </div>
    </div>`;

  return `
    <div class="sectie-kop"><h2>Zaadtrommel</h2>
      <button class="knop klein" data-zaden-tekst>📄 Als tekst</button>
      <button class="knop klein" data-nieuw-zaad>+ Nieuw zakje</button></div>
    ${!data.zaden.length ? leegTekst : `
      ${nuZaai.length ? `
        <div class="sectie-kop"><h2>🌱 Kan nu gezaaid worden (${maandNaam})</h2></div>
        ${nuZaai.map(kaart).join("")}` : ""}
      ${rest.length ? `
        ${nuZaai.length ? '<div class="sectie-kop"><h2>Overige zaden</h2></div>' : ""}
        ${rest.map(kaart).join("")}` : ""}`}
    ${archief.length ? `
      <div class="kaart" style="padding:8px 12px;">
        <button class="knop klein" data-zaad-archief>${zaadArchiefOpen ? "▲ Lege zakjes sluiten" : "🗄️ Lege zakjes (" + archief.length + ")"}</button>
      </div>
      ${zaadArchiefOpen ? `
      <p style="font-size:0.8rem; color:var(--grijs); margin-bottom:8px;">Opnieuw vullen = nieuwe verpakkingsdatum en weer 100% inhoud. De zakjefoto blijft bewaard. Eén rij per soort — dubbele zakjes worden niet bewaard.</p>
      ${archief.map(archiefRij).join("")}` : ""}` : ""}
    <div class="kaart">
      <h2>Zaden goed bewaren</h2>
      <p style="font-size:0.88rem; line-height:1.5;">Koel, donker en droog — bijv. in een afgesloten potje met etiket (soort + jaar).
      Zelf geoogst zaad eerst goed laten drogen op een droge doek.</p>
      <h2 style="margin-top:12px;">Kiemkracht-testen</h2>
      <p style="font-size:0.88rem; line-height:1.5;">Twijfel je aan oud zaad? Leg 10 zaden op vochtig keukenpapier in een bakje.
      Kiemt er na een week 7 of meer? Dan kun je ze gewoon zaaien.</p>
    </div>`;
};

// ---------- BUREN (companion planting) ----------
views.buren = function () {
  const kaart = (sleutel, info) => `
    <div class="kaart plaag">
      <h3>${escape(sleutel)}</h3>
      ${info.goed.length ? `<p><span style="color:var(--groen); font-weight:600;">✓ Goede buren:</span> ${info.goed.map(escape).join(", ")}</p>` : ""}
      ${info.slecht.length ? `<p><span style="color:var(--rood); font-weight:600;">✗ Vermijd:</span> ${info.slecht.map(escape).join(", ")}</p>` : ""}
    </div>`;
  return `
    <div class="sectie-kop"><h2>Companion planting</h2></div>
    <div class="kaart"><p style="font-size:0.85rem; color:var(--grijs); line-height:1.5;">
      Sommige gewassen versterken elkaar (betere groei, minder plagen), anderen remmen elkaar af.
      Zet goede buren naast elkaar op hetzelfde perk en houd slechte combinaties uit elkaar.</p></div>
    ${Object.entries(COMPANION).map(([s, i]) => kaart(s, i)).join("")}`;
};

// ---------- PLAGEN ----------
views.plagen = function () {
  return `
    <div class="sectie-kop"><h2>Plagen & ziektes</h2></div>
    ${PLAGEN.map(p => `
      <div class="kaart plaag">
        <div class="kop-rij"><h3>${escape(p.naam)}</h3></div>
        <p><strong>Herkennen:</strong> ${escape(p.herkennen)}</p>
        <p class="aanpak">${escape(p.aanpak)}</p>
      </div>`).join("")}`;
};

// ---------- MEER ----------
// ---------- COMPOST ----------
function compostKlaarDatum(start) {
  if (!start) return null;
  const d = new Date(start + "T00:00:00");
  d.setMonth(d.getMonth() + 9);
  return d.toISOString().slice(0, 10);
}

function compostFormulier(hoop) {
  hoop = hoop || {};
  return `
    <label class="veld">Naam<input name="naam" required value="${escape(hoop.naam || "")}" placeholder="bijv. Composthoop 1"></label>
    <label class="veld">Gestart op<input type="date" name="startDatum" required value="${escape(hoop.startDatum || vandaagISO())}"></label>
    <label class="veld">Opmerking (optioneel)<input name="opmerking" value="${escape(hoop.opmerking || "")}" placeholder="bijv. palletbak, 1 m³"></label>
    ${hoop.id ? "" : `<label class="check-rij" style="font-weight:600;">
      <input type="checkbox" name="herinnering" checked style="width:auto">
      Herinnering: elke 4 weken omdraaien (komt in je takenlijst)
    </label>`}`;
}

views.compost = function () {
  const lijst = data.compost.map(h => {
    const klaar = compostKlaarDatum(h.startDatum);
    const geleden = h.laatsteDraai ? -dagenVerschil(h.laatsteDraai) : null;
    const draaiTekst = !h.laatsteDraai ? "nog nooit omgedraaid"
      : geleden === 0 ? "vandaag omgedraaid"
      : "laatst omgedraaid " + mooieDatum(h.laatsteDraai) + " (" + geleden + " d. geleden)";
    return `
      <div class="kaart">
        <div class="item">
          <div class="info">
            <div class="titel">♻️ ${escape(h.naam)}</div>
            <div class="sub">gestart ${mooieDatum(h.startDatum)}${h.opmerking ? " · " + escape(h.opmerking) : ""}</div>
            <div class="sub">geschat klaar: ${klaar ? mooieDatum(klaar) : "—"}</div>
            <div class="sub">${draaiTekst}</div>
          </div>
          <div class="acties">
            <button class="knop klein" data-draai-compost="${h.id}">↻ Omdraaien</button>
            <button class="knop klein secundair" data-bewerk-compost="${h.id}">Bewerk</button>
            <button class="knop klein gevaar" data-verwijder-compost="${h.id}">×</button>
          </div>
        </div>
      </div>`;
  }).join("");

  return `
    <div class="sectie-kop"><h2>Compost</h2>
      <button class="knop klein" data-nieuw-compost>+ Nieuwe hoop</button></div>
    ${lijst || '<div class="kaart"><div class="leeg">Nog geen composthoop. Start er één — de app onthoudt wanneer hij naar verwachting klaar is en herinnert je aan het omdraaien.</div></div>'}
    <div class="kaart">
      <h2>✅ Mag erin</h2>
      <p style="font-size:0.88rem;">Groente- en fruitresten, koffiedik, eierschalen, tuinafval, klein snoeiafval, bladeren, stro.</p>
      <h2 style="margin-top:12px;">🚫 Niet erin</h2>
      <p style="font-size:0.88rem;">Gekookt eten, vlees en vis, zieke planten, onkruid met zaden, kattenbakhoudend afval, veel citrus.</p>
    </div>`;
};

// Meer-tab: subtab-hub voor de naslag- en beheersecties
const MEER_SUBTABS = [
  ["beheer", "Beheer"],
  ["planner", "Planner"],
  ["logboek", "Logboek"],
  ["kalender", "Kalender"],
  ["buren", "Buren"],
  ["plagen", "Plagen"],
  ["bewaren", "Bewaren"],
  ["compost", "Compost"]
];
let meerSubtab = "beheer";

views.meer = function () {
  const rij = MEER_SUBTABS.map(([id, label]) =>
    `<button data-subtab="${id}" class="${id === meerSubtab ? "active" : ""}">${label}</button>`).join("");
  return `
    <div class="sectie-kop"><h2>Meer</h2></div>
    <div class="tabs subtabs" id="subtabs">${rij}</div>
    ${views[meerSubtab]()}`;
};

// opslagverbruik: JSON-grootte van de data, foto's apart geteld (localStorage-limiet is ±5 MB)
function opslagInfo() {
  // gegevens staan in localStorage (±5 MB); foto's in IndexedDB (honderden MB's)
  let fotos = 0;
  Object.values(fotoCache).forEach(v => { fotos += v.length; });
  const tekst = JSON.stringify(data).length;
  return { tekst, fotos, limiet: 5 * 1024 * 1024 };
}

function fmtKb(bytes) {
  return bytes >= 1024 * 1024 ? (bytes / (1024 * 1024)).toFixed(1).replace(".", ",") + " MB"
    : Math.round(bytes / 1024) + " kB";
}

function opslagKaart() {
  const o = opslagInfo();
  const pct = Math.min(100, Math.round(o.tekst / o.limiet * 100));
  const kleur = pct > 85 ? "var(--rood)" : pct > 60 ? "var(--oranje)" : "var(--groen)";
  return `
    <div class="kaart">
      <h2>💾 Opslag</h2>
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:8px;">
        Gegevens: <strong>${fmtKb(o.tekst)}</strong> van de ±5 MB lokale opslag.</p>
      <div style="background:var(--achtergrond); border-radius:6px; height:10px; overflow:hidden; margin-bottom:6px;">
        <div style="background:${kleur}; width:${pct}%; height:100%;"></div>
      </div>
      <p style="font-size:0.78rem; color:var(--grijs); margin-bottom:8px;">${pct}% gebruikt${pct > 85 ? " — maak een back-up" : ""}</p>
      <p style="font-size:0.85rem; color:var(--grijs);">
        Foto's: <strong>${fmtKb(o.fotos)}</strong> in aparte foto-opslag — daar past honderden MB's,
        dus log gerust alles met foto's erbij. Back-upbestanden bevatten de foto's automatisch.</p>
    </div>`;
}

views.beheer = function () {
  return `
    ${oogstGewichtKaart()}
    ${opslagKaart()}
    <div class="kaart">
      <h2>📊 Seizoensexport</h2>
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:10px;">
        Alle teelten van al je jaren in één tabel: zaai-, tray- en uitplantdata, oogstdatum, hoe lang alles duurde en wat het opleverde. Opent in Excel — ideaal om aan het eind van het seizoen je planning voor volgend jaar scherper te maken.</p>
      <button class="knop" data-export-oogstjaar>📊 Exporteren naar Excel (CSV)</button>
    </div>
    <div class="kaart">
      <h2>Back-up maken</h2>
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:10px;">
        Je gegevens staan op dit apparaat. Maak regelmatig een back-upbestand
        en bewaar het bijv. in je e-mail of op Google Drive.</p>
      <button class="knop" data-export>⬇ Back-up downloaden</button>
    </div>
    <div class="kaart">
      <h2>Terugzetten</h2>
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:10px;">
        Let op: dit vervangt de huidige gegevens.</p>
      <input type="file" id="import-bestand" accept=".json" style="font-size:0.85rem;">
    </div>
    <div class="kaart">
      <h2>Alles wissen</h2>
      <button class="knop gevaar" data-wis-alles>Alle gegevens wissen</button>
    </div>
    <p style="text-align:center; font-size:0.75rem; color:var(--grijs);">Moestuin-app versie ${APP_VERSIE}</p>`;
};

// ============================================================
// RENDERING & EVENTS
// ============================================================
let huidigeTab = "start";

// centraal: subtabs binnen Meer
function gaNaarSubtab(sub) {
  meerSubtab = sub;
  render();
  window.scrollTo(0, 0);
}

function render() {
  document.getElementById("inhoud").innerHTML = views[huidigeTab]();
  document.querySelectorAll("#tabs button").forEach(b =>
    b.classList.toggle("active", b.dataset.tab === huidigeTab));
  if (huidigeTab === "start") misschienWeerVerversen();
}

function gaNaar(tab) {
  huidigeTab = tab;
  render();
  window.scrollTo(0, 0);
}

document.getElementById("tabs").addEventListener("click", e => {
  const btn = e.target.closest("button[data-tab]");
  if (btn) gaNaar(btn.dataset.tab);
});

document.getElementById("datum-vandaag").textContent =
  new Date().toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" });

// centrale klik-afhandeling
document.getElementById("inhoud").addEventListener("click", e => {
  const d = e.target.dataset;

  const subtabBtn = e.target.closest("button[data-subtab]");
  if (subtabBtn) return gaNaarSubtab(subtabBtn.dataset.subtab);

  const openGewas = e.target.closest("[data-open-gewas]");
  if (openGewas) {
    openGewasId = openGewasId === openGewas.dataset.openGewas ? null : openGewas.dataset.openGewas;
    render();
    return;
  }

  const fotoKlik = e.target.closest("[data-foto]");
  if (fotoKlik) {
    const [soort, id, kant] = fotoKlik.dataset.foto.split("|");
    let src;
    if (soort === "log") {
      const l = data.logboek.find(x => x.id === id);
      src = l && l.foto;
    } else if (soort === "zaad") {
      const zz = data.zaden.find(x => x.id === id);
      src = zz && zz.foto;
    } else {
      const g = data.gewassen.find(x => x.id === soort);
      src = g && (id === "voor" ? g.fotoVoor : g.fotoAchter);
    }
    const lb = document.createElement("div");
    lb.id = "lightbox";
    lb.innerHTML = `<img src="${src}" alt="zadenzakje ${kant}">`;
    lb.onclick = () => lb.remove();
    document.body.appendChild(lb);
    return;
  }

  if (d.plan !== undefined) {
    plannerPerk = document.getElementById("planner-perk").value;
    plannerGewas = document.getElementById("planner-gewas").value.trim();
    plannerAfstand = parseInt(document.getElementById("planner-afstand").value, 10) || 0;
    plannerVerspringend = document.getElementById("planner-verspringend").checked;
    if (!plannerGewas) return toast("Vul eerst een hoofdgewas in");
    const perk = data.perken.find(p => p.id === plannerPerk);
    plannerResultaat = perk ? berekenPlanner(perk, plannerGewas, plannerAfstand, plannerVerspringend) : null;
    return render();
  }

  if (d.planPerk) {
    plannerPerk = d.planPerk;
    plannerResultaat = null;
    return gaNaar("planner");
  }

  if (d.ga) return gaNaar(d.ga);

  if (d.afvink !== undefined || e.target.matches('input[data-afvink]')) return; // via change-event

  if (d.nieuwPerk !== undefined || d.nieuwPerk === "") {
    return openModal("Nieuw perk", perkFormulier(), w => {
      data.perken.push({
        id: uid(), naam: w.naam, soort: w.soort || "buiten", opmerking: w.opmerking, kleur: w.kleur || null,
        breedte: parseInt(w.breedte, 10) || null,
        lengte: parseInt(w.lengte, 10) || null
      });
      bewaar(); render(); toast("Perk toegevoegd");
    });
  }
  if (d.bewerkPerk) {
    const perk = data.perken.find(p => p.id === d.bewerkPerk);
    return openModal("Perk bewerken", perkFormulier(perk), w => {
      Object.assign(perk, {
        naam: w.naam, soort: w.soort || "buiten", opmerking: w.opmerking, kleur: w.kleur || null,
        breedte: parseInt(w.breedte, 10) || null,
        lengte: parseInt(w.lengte, 10) || null
      });
      bewaar(); render(); toast("Perk bijgewerkt");
    });
  }
  if (d.verwijderPerk) {
    return bevestig("Perk verwijderen? Gewassen die eraan hangen blijven bestaan.", () => {
      data.perken = data.perken.filter(p => p.id !== d.verwijderPerk);
      bewaar(); render(); toast("Perk verwijderd");
    });
  }

  if (d.nieuwGewas !== undefined) {
    return openModal("Nieuw gewas", gewasFormulier(), async w => {
      const fotoVoor = await slaFotoOp(await leesAfbeelding(gekozenFoto("foto-voor-bestand", "foto-voor-camera")));
      const fotoAchter = await slaFotoOp(await leesAfbeelding(gekozenFoto("foto-achter-bestand", "foto-achter-camera")));
      const pakje = w.trommelKeuze ? data.zaden.find(x => x.id === w.trommelKeuze) : null;
      const nieuwGewas = {
        id: uid(), naam: w.naam, ras: w.ras || (pakje ? pakje.ras : "") || "", perkId: w.perkId || null,
        zaaidatum: w.zaaidatum || null, oogstDatum: w.oogstDatum || null,
        status: w.status, opmerking: w.opmerking,
        voorzaai: !!w.voorzaai,
        trayDatum: w.voorzaai ? (w.zaaidatum || null) : null,
        uitplantDatum: w.voorzaai ? (w.uitplantDatum || null) : null,
        reden: w.reden || null, type: w.tomaatType || w.knoflookType || null,
        fotoVoor: fotoVoor || (pakje ? pakje.foto : null) || null, fotoAchter: fotoAchter || null,
        jaar: new Date().getFullYear()
      };
      data.gewassen.push(nieuwGewas);
      regelOpvolgerTaak(nieuwGewas);
      if (w.standaardTaken) maakStandaardTaken(nieuwGewas);
      maakSpecialeTaken(nieuwGewas);
      const uitkomst = pakje ? zakjeGebruik(pakje, parseInt(w.zaadGebruik, 10) || 0) : null;
      bewaar(); render();
      const zakjeMelding = uitkomst === "dubbel" ? " — zakje op, stond al in het archief"
        : uitkomst === "leeg" ? " — zakje op, naar het archief 🧙"
        : uitkomst === "deel" ? ` — zakje: nog ±${pakje.hoeveelheid}% over` : "";
      toast(inTrayFase(nieuwGewas)
        ? "Gewas in tray — standaardtaken komen bij uitplanten 🌱" + zakjeMelding
        : "Gewas toegevoegd" + zakjeMelding + " 🌱");
    });
  }
  if (d.bewerkGewas) {
    const g = data.gewassen.find(x => x.id === d.bewerkGewas);
    return openModal("Gewas bewerken", gewasFormulier(g), async w => {
      const fotoVoor = await slaFotoOp(await leesAfbeelding(gekozenFoto("foto-voor-bestand", "foto-voor-camera")));
      const fotoAchter = await slaFotoOp(await leesAfbeelding(gekozenFoto("foto-achter-bestand", "foto-achter-camera")));
      const kwamUitTray = inTrayFase(g) && !!w.uitplantDatum;
      const oudeStatus = g.status;
      const oudPerk = g.perkId;
      Object.assign(g, {
        naam: w.naam, ras: w.ras, perkId: w.perkId || null,
        zaaidatum: w.zaaidatum || null, oogstDatum: w.oogstDatum || null,
        status: w.status, opmerking: w.opmerking,
        voorzaai: !!w.voorzaai,
        trayDatum: w.voorzaai ? (w.zaaidatum || g.trayDatum || null) : null,
        uitplantDatum: w.voorzaai ? (w.uitplantDatum || null) : null,
        reden: w.reden || null, type: w.tomaatType || w.knoflookType || null,
        fotoVoor: w.verwijderFotoVoor ? null : (fotoVoor || g.fotoVoor || null),
        fotoAchter: w.verwijderFotoAchter ? null : (fotoAchter || g.fotoAchter || null)
      });
      regelOpvolgerTaak(g);
      if (kwamUitTray || (oudeStatus === "gezaaid" && (g.status === "groeit" || g.status === "oogsten"))) {
        maakStandaardTaken(g);
      }
      werkWaterTakenBij(g.perkId);
      if ((oudPerk || null) !== (g.perkId || null)) werkWaterTakenBij(oudPerk);
      bewaar(); render(); toast(kwamUitTray ? "Uitgeplant — standaardtaken gestart 🌱" : "Gewas bijgewerkt");
    });
  }
  if (d.verwijderGewas) {
    return bevestig("Gewas verwijderen? Ook de logboeknotities blijven staan.", () => {
      const perk = (data.gewassen.find(g => g.id === d.verwijderGewas) || {}).perkId;
      data.gewassen = data.gewassen.filter(g => g.id !== d.verwijderGewas);
      data.oogsten = data.oogsten.filter(o => o.cropId !== d.verwijderGewas);
      data.taken = data.taken.filter(t => !(t.cropId === d.verwijderGewas && t.eenmalig));
      if (data.momentGedaan) {
        for (const k of Object.keys(data.momentGedaan)) {
          if (k.startsWith(d.verwijderGewas + "|")) delete data.momentGedaan[k];
        }
      }
      werkWaterTakenBij(perk);
      bewaar(); render(); toast("Gewas verwijderd");
    });
  }

  if (d.nieuwOogst !== undefined) {
    if (!data.gewassen.some(x => !teeltAfgerond(x))) return toast("Voeg eerst een gewas toe");
    return openModal("Oogst registreren", oogstFormulier(null), w => {
      const g = data.gewassen.find(x => x.id === w.gewasId);
      if (!g) return;
      data.oogsten.push({
        id: uid(), cropId: g.id, datum: w.datum,
        hoeveelheid: parseFloat(w.hoeveelheid) || 0,
        eenheid: w.eenheid, opmerking: w.opmerking
      });
      bewaar(); render(); toast("Oogst geregistreerd \ud83c\udf45");
    });
  }

  if (d.oogstGewas) {
    const g = data.gewassen.find(x => x.id === d.oogstGewas);
    return openModal("Oogst registreren", oogstFormulier(g), w => {
      data.oogsten.push({
        id: uid(), cropId: g.id, datum: w.datum,
        hoeveelheid: parseFloat(w.hoeveelheid) || 0,
        eenheid: w.eenheid, opmerking: w.opmerking
      });
      bewaar(); render(); toast("Oogst geregistreerd 🍅");
    });
  }

  if (d.nieuwTaak !== undefined) {
    return openModal("Nieuwe taak", taakFormulier(), w => {
      data.taken.push({
        id: uid(), naam: w.naam, perkId: w.perkId || null, cropId: w.cropId || null,
        freqDagen: Math.max(1, parseInt(w.freqDagen, 10) || 1),
        volgendeDatum: w.volgendeDatum, watertaak: !!w.watertaak, eenmalig: !!w.eenmalig
      });
      bewaar(); render(); toast("Taak toegevoegd");
    });
  }
  if (d.sjabloon !== undefined) {
    const s = TAAKSJABLONEN[parseInt(d.sjabloon, 10)];
    return openModal("Nieuwe taak: " + s.naam, taakFormulier({ naam: s.naam, freqDagen: s.freqDagen }), w => {
      data.taken.push({
        id: uid(), naam: w.naam, perkId: w.perkId || null, cropId: w.cropId || null,
        freqDagen: Math.max(1, parseInt(w.freqDagen, 10) || 1),
        volgendeDatum: w.volgendeDatum, eenmalig: !!w.eenmalig
      });
      bewaar(); render(); toast("Taak toegevoegd");
    });
  }
  if (d.bewerkTaak) {
    const t = data.taken.find(x => x.id === d.bewerkTaak);
    return openModal("Taak bewerken", taakFormulier(t), w => {
      Object.assign(t, {
        naam: w.naam, perkId: w.perkId || null, cropId: w.cropId || null,
        freqDagen: Math.max(1, parseInt(w.freqDagen, 10) || 1),
        volgendeDatum: w.volgendeDatum, watertaak: !!w.watertaak, eenmalig: !!w.eenmalig
      });
      bewaar(); render(); toast("Taak bijgewerkt");
    });
  }
  if (d.verwijderTaak) {
    return bevestig("Taak verwijderen?", () => {
      data.taken = data.taken.filter(t => t.id !== d.verwijderTaak);
      bewaar(); render(); toast("Taak verwijderd");
    });
  }

  if (d.nieuwLog !== undefined || d.logGewas) {
    const voorGewas = d.logGewas || "";
    return openModal("Nieuwe notitie", logFormulier({ cropId: voorGewas }), async w => {
      const foto = await slaFotoOp(await leesAfbeelding(gekozenFoto("log-foto-bestand", "log-foto-camera")));
      data.logboek.push({
        id: uid(), cropId: w.cropId || null, datum: w.datum,
        type: w.type, tekst: w.tekst, foto: foto || null
      });
      bewaar(); render(); toast("Notitie toegevoegd");
      if (w.type !== "zaai" || !w.cropId) return;
      const gewas = data.gewassen.find(x => x.id === w.cropId);
      const kandidaten = gewas ? zaadKandidatenVoorGewas(gewas.naam) : [];
      if (!kandidaten.length) return;
      setTimeout(() => {
        openModal("Zakje bijwerken", zaadGebruikFormulier(kandidaten), v => {
          const z = data.zaden.find(x => x.id === (v.zaadId || kandidaten[0].id));
          if (!z) return;
          const gebruikt = parseInt(v.gebruikt, 10) || 0;
          if (!gebruikt) return;
          const uitkomst = zakjeGebruik(z, gebruikt);
          bewaar(); render();
          if (uitkomst === "dubbel") toast(`${z.soort}: zakje op — stond al in het archief, kopie weggehaald 🧙`);
          else if (uitkomst === "leeg") toast(`${z.soort}: zakje op — naar het archief 🧙`);
          else toast(`${z.soort}: nog ±${z.hoeveelheid ?? 100}% over`);
        });
      }, 0);
    });
  }
  if (d.verwijderLog) {
    return bevestig("Notitie verwijderen?", () => {
      data.logboek = data.logboek.filter(l => l.id !== d.verwijderLog);
      bewaar(); render(); toast("Notitie verwijderd");
    });
  }

  if (d.zetLocatie !== undefined) {
    if (!navigator.geolocation) return toast("Locatie niet beschikbaar op dit apparaat");
    return navigator.geolocation.getCurrentPosition(
      pos => {
        const loc = { lat: Math.round(pos.coords.latitude * 10000) / 10000,
          lon: Math.round(pos.coords.longitude * 10000) / 10000 };
        try { localStorage.setItem(LOCATIE_SLEUTEL, JSON.stringify(loc)); } catch {}
        toast("Locatie ingesteld — weer wordt opgehaald…");
        haalWeer(true).then(w => { if (w) render(); });
      },
      () => toast("Locatie geweigerd — standaard Cruquius blijft in gebruik"),
      { timeout: 10000 }
    );
  }

  if (d.maand) {
    kalenderMaand = ((kalenderMaand - 1 + parseInt(d.maand, 10) + 12) % 12) + 1;
    return render();
  }

  if (d.nieuwCompost !== undefined) {
    return openModal("Nieuwe composthoop", compostFormulier(), w => {
      data.compost.push({
        id: uid(), naam: w.naam, startDatum: w.startDatum,
        opmerking: w.opmerking, laatsteDraai: null
      });
      if (w.herinnering) {
        data.taken.push({
          id: uid(), naam: "Compost omdraaien (" + w.naam + ")", perkId: null, cropId: null,
          freqDagen: 28, volgendeDatum: isoOverDagen(28)
        });
      }
      bewaar(); render(); toast("Composthoop toegevoegd ♻️");
    });
  }
  if (d.bewerkCompost) {
    const h = data.compost.find(x => x.id === d.bewerkCompost);
    return openModal("Composthoop bewerken", compostFormulier(h), w => {
      Object.assign(h, { naam: w.naam, startDatum: w.startDatum, opmerking: w.opmerking });
      bewaar(); render(); toast("Composthoop bijgewerkt");
    });
  }
  if (d.draaiCompost) {
    const h = data.compost.find(x => x.id === d.draaiCompost);
    if (!h) return;
    h.laatsteDraai = vandaagISO();
    bewaar(); render(); toast("Omdraaien geregistreerd ♻️");
  }
  if (d.verwijderCompost) {
    return bevestig("Composthoop verwijderen?", () => {
      data.compost = data.compost.filter(x => x.id !== d.verwijderCompost);
      bewaar(); render(); toast("Composthoop verwijderd");
    });
  }

  const zaadInfoKlik = e.target.closest("[data-zaad-info]");
  if (zaadInfoKlik) {
    const z = data.zaden.find(x => x.id === zaadInfoKlik.dataset.zaadInfo);
    if (z) toonInfo(z.soort, zaadDetailHtml(z));
    return;
  }

  if (d.zadenTekst !== undefined) {
    const tekst = zadenTekst();
    toonInfo("Zaden als tekst", `
      <textarea id="zaden-tekst-veld" readonly style="width:100%; height:45vh; font-family:monospace; font-size:0.78rem; white-space:pre; resize:vertical;">${escape(tekst)}</textarea>
      <div class="modal-knoppen">
        <button type="button" class="knop secundair" id="zaden-tekst-kopieer">📋 Kopiëren</button>
        <button type="button" class="knop" id="zaden-tekst-download">💾 Downloaden (.txt)</button>
      </div>`);
    document.getElementById("zaden-tekst-kopieer").onclick = async () => {
      try {
        await navigator.clipboard.writeText(tekst);
        toast("Zadenlijst gekopieerd — plakken maar");
      } catch {
        document.getElementById("zaden-tekst-veld").select();
        document.execCommand("copy");
        toast("Zadenlijst gekopieerd");
      }
    };
    document.getElementById("zaden-tekst-download").onclick = () => {
      const blob = new Blob([tekst], { type: "text/plain;charset=utf-8" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "moestuin-zaden-" + new Date().getFullYear() + ".txt";
      a.click();
      URL.revokeObjectURL(a.href);
      toast("Zadenlijst gedownload");
    };
    return;
  }

  if (d.hittegolf !== undefined) {
    data.hittegolf = !data.hittegolf;
    for (const t of data.taken.filter(t => t.naam === "Watergeven")) {
      if (data.hittegolf) { t.freqDagen = 1; t.volgendeDatum = vandaagISO(); }
      else werkWaterTakenBij(t.perkId);
    }
    bewaar(); render();
    toast(data.hittegolf ? "☀️ Hittegolf — alle watertaken staan nu op dagelijks" : "💧 Normaal schema terug");
    return;
  }

  if (d.zaadArchief !== undefined) {
    zaadArchiefOpen = !zaadArchiefOpen;
    render();
    return;
  }

  if (d.nieuwZaad !== undefined) {
    return openModal("Nieuw zakje zaad", zaadFormulier(), async w => {
      const fotoVan = data.zaden.find(x => x.id === w.fotoVan);
      const foto = fotoVan ? fotoVan.foto : await slaFotoOp(await leesAfbeelding(gekozenFoto("zaad-foto-bestand", "zaad-foto-camera")));
      data.zaden.push({
        id: uid(), soort: w.soort, ras: w.ras, bron: w.bron === "eigen" ? "eigen" : "gekocht",
        verpakkingsdatum: w.verpakkingsdatum, type: w.tomaatType || w.knoflookType || null,
        hoeveelheid: Math.min(100, Math.max(0, parseInt(w.hoeveelheid, 10) || 100)),
        foto: foto || null, opmerking: w.opmerking
      });
      const nw = data.zaden[data.zaden.length - 1];
      const uitkomst = nw.hoeveelheid <= 0 ? zakjeLeeg(nw) : null;
      bewaar(); render();
      toast(uitkomst === "dubbel" ? "Zakje toegevoegd \u2014 stond al leeg in het archief, kopie weggehaald \ud83e\udeb5" : "Zakje toegevoegd \ud83e\udeb5");
    });
  }
  if (d.bewerkZaad) {
    const z = data.zaden.find(x => x.id === d.bewerkZaad);
    return openModal("Zakje bewerken", zaadFormulier(z), async w => {
      const fotoVan = data.zaden.find(x => x.id === w.fotoVan);
      const foto = fotoVan ? fotoVan.foto : await slaFotoOp(await leesAfbeelding(gekozenFoto("zaad-foto-bestand", "zaad-foto-camera")));
      Object.assign(z, {
        soort: w.soort, ras: w.ras, bron: w.bron === "eigen" ? "eigen" : "gekocht",
        verpakkingsdatum: w.verpakkingsdatum, type: w.tomaatType || w.knoflookType || null,
        hoeveelheid: Math.min(100, Math.max(0, parseInt(w.hoeveelheid, 10) || 100)),
        foto: w.verwijderFoto ? null : (fotoVan ? fotoVan.foto : (foto || z.foto || null)),
        opmerking: w.opmerking
      });
      const uitkomst = z.hoeveelheid <= 0 ? zakjeLeeg(z) : null;
      bewaar(); render();
      toast(uitkomst === "dubbel" ? "Zakje bijgewerkt \u2014 leeg, kopie in het archief weggehaald" : "Zakje bijgewerkt");
    });
  }
  if (d.verwijderZaad) {
    return bevestig("Zakje definitief verwijderen (ook uit het archief)?", () => {
      data.zaden = data.zaden.filter(x => x.id !== d.verwijderZaad);
      bewaar(); render(); toast("Zakje verwijderd");
    });
  }
  if (d.herstelZaad) {
    const z = data.zaden.find(p => p.id === d.herstelZaad);
    if (!z) return;
    return openModal("Zakje opnieuw vullen", `
      <p style="font-size:0.85rem; color:var(--grijs); margin-bottom:8px;">🧙 ${escape(z.soort)}${z.ras ? " (" + escape(z.ras) + ")" : ""} — ${z.bron === "eigen" ? "zelf geoogst" : "gekocht"}</p>
      <label class="veld">Nieuwe verpakkings- of oogstdatum<input type="date" name="datum" required value="${vandaagISO()}"></label>
      <label class="veld">Inhoud van zakje (%)<input type="number" name="hoeveelheid" min="1" max="100" value="100"></label>`, w => {
      z.verpakkingsdatum = w.datum || vandaagISO();
      z.hoeveelheid = Math.min(100, Math.max(1, parseInt(w.hoeveelheid, 10) || 100));
      bewaar(); render(); toast(`${z.soort}: weer gevuld — verpakt ${mooieDatumJaar(z.verpakkingsdatum)}`);
    });
  }
  if (d.kopieerZaad) {
    const z = data.zaden.find(x => x.id === d.kopieerZaad);
    if (!z) return;
    return openModal("Zakje toevoegen — " + z.soort, zaadFormulier({
      soort: z.soort, ras: z.ras, bron: z.bron, foto: z.foto, hoeveelheid: 100, verpakkingsdatum: vandaagISO(), type: z.type
    }), async w => {
      const fotoVan = data.zaden.find(x => x.id === w.fotoVan);
      const geupload = fotoVan ? null : await slaFotoOp(await leesAfbeelding(gekozenFoto("zaad-foto-bestand", "zaad-foto-camera")));
      const foto = w.verwijderFoto ? null : (fotoVan ? fotoVan.foto : (geupload || z.foto || null));
      data.zaden.push({
        id: uid(), soort: w.soort, ras: w.ras, bron: w.bron === "eigen" ? "eigen" : "gekocht",
        verpakkingsdatum: w.verpakkingsdatum, type: w.tomaatType || w.knoflookType || null,
        hoeveelheid: Math.min(100, Math.max(0, parseInt(w.hoeveelheid, 10) || 100)),
        foto: foto || null, opmerking: w.opmerking
      });
      const nw = data.zaden[data.zaden.length - 1];
      const uitkomst = nw.hoeveelheid <= 0 ? zakjeLeeg(nw) : null;
      bewaar(); render();
      toast(uitkomst === "dubbel" ? `Nieuw zakje ${w.soort} — stond al leeg in het archief, kopie weggehaald 🧵` : `Nieuw zakje ${w.soort} toegevoegd 🧵`);
    });
  }

  if (d.exportOogstjaar !== undefined) {
    const blob = new Blob([oogstjaarCsv()], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "moestuin-seizoen-" + new Date().getFullYear() + ".csv";
    a.click();
    URL.revokeObjectURL(a.href);
    return toast("Seizoensexport gedownload — opent in Excel");
  }

  if (d.export !== undefined) {
    const blob = new Blob([JSON.stringify(dataMetInlineFotos(), null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "cruquius-crafts-backup-" + vandaagISO() + ".json";
    a.click();
    URL.revokeObjectURL(a.href);
    return toast("Back-up gedownload");
  }

  if (d.wisAlles !== undefined) {
    return bevestig("Alles wissen? Dit kan niet ongedaan gemaakt worden. Maak eerst een back-up!", () => {
      data = legeData();
      bewaar(); render(); toast("Alle gegevens gewist");
    });
  }
});

// taak afvinken (change-event)
document.getElementById("inhoud").addEventListener("change", e => {
  if (e.target.matches("input[data-afvink]")) {
    const taak = data.taken.find(t => t.id === e.target.dataset.afvink);
    if (!taak) return;
    if (taak.eenmalig) {
      if (taak.moment) {
        data.momentGedaan = data.momentGedaan || {};
        data.momentGedaan[taak.cropId + "|" + taak.naam] = true;
      }
      data.taken = data.taken.filter(t => t.id !== taak.id);
      bewaar();
      toast(`"${taak.naam}" afgevinkt — taak afgerond 🌾`);
      render();
      return;
    }
    const laatste = new Date(taak.volgendeDatum + "T00:00:00");
    const nu = new Date(vandaagISO() + "T00:00:00");
    const basis = laatste > nu ? laatste : nu;
    basis.setDate(basis.getDate() + taak.freqDagen);
    taak.volgendeDatum = basis.toISOString().slice(0, 10);
    bewaar();
    toast(`"${taak.naam}" gedaan — volgende keer ${mooieDatum(taak.volgendeDatum)}`);
    render();
  }
});

// importeren
document.addEventListener("change", e => {
  if (e.target.id !== "import-bestand") return;
  const bestand = e.target.files[0];
  if (!bestand) return;
  const lezer = new FileReader();
  lezer.onload = async () => {
    try {
      const nieuw = JSON.parse(lezer.result);
      if (!Array.isArray(nieuw.perken) || !Array.isArray(nieuw.gewassen)) throw new Error("onjuist formaat");
      data = Object.assign(legeData(), nieuw);
      await migreerFotos();
      render(); toast("Back-up teruggezet");
    } catch {
      toast("Ongeldig back-upbestand");
    }
  };
  lezer.readAsText(bestand);
});

// service worker registreren (offline gebruik) + automatisch herladen bij nieuwe versie
const APP_VERSIE = "2.66";
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
  let reedsHerladen = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (reedsHerladen) return;
    reedsHerladen = true;
    location.reload();
  });
}

(async () => {
  await laadFotos();
  await migreerFotos();
  render();
})();
