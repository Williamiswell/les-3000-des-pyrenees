import * as ml from '../vendor/maplibre/maplibre-gl.mjs';
import { etat } from './donnees.js';
import { $, $$, h, poser, icone, message } from './ui.js';

// Avis propre à la carte : posé dans la carte, à l'écart des boutons, bref, effacé dès qu'on change d'écran.
let fin; const cacherAvis = () => { clearTimeout(fin); $('#avis-carte').hidden = true; };
function avis(t, demande = false) { const e = $('#avis-carte'); e.textContent = t; e.className = demande ? 'demande' : ''; e.hidden = false; const vu = e.offsetParent !== null; if (!vu) cacherAvis(); else { clearTimeout(fin); fin = setTimeout(cacherAvis, 5000); } return vu; }
addEventListener('hashchange', cacherAvis);

const FORET = '#0B2E24', ALPAGE = '#5E7F66', ORANGE = '#F07F2F';
const wmts = (base, couche, style, jeu, f) => `${base}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${couche}&STYLE=${style}&TILEMATRIXSET=${jeu}&FORMAT=${f}&TILEMATRIX={z}&TILECOL={x}&TILEROW={y}`;
const GP = 'https://data.geopf.fr/wmts', ES = 'https://www.ign.es/wmts';
const URL_FR = wmts(GP, 'ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'PM', 'image/jpeg'), URL_ES = wmts(`${ES}/pnoa-ma`, 'OI.OrthoimageCoverage', 'default', 'GoogleMapsCompatible', 'image/jpeg');
export const FONDS = {
  topo: { nom: 'OpenTopoMap', detail: 'France et Espagne, sentiers', tuiles: ['a', 'b', 'c'].map(s => `https://${s}.tile.opentopomap.org/{z}/{x}/{y}.png`), max: 16, credit: '© <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA), © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' },
  plan: { nom: 'Plan IGN', detail: 'Côté français surtout', tuiles: [wmts(GP, 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'PM', 'image/png')], max: 18, credit: '<a href="https://www.ign.fr">© IGN – Plan IGN</a>' },
  espagne: { nom: 'Carte espagnole', detail: 'MTN, Espagne seulement', tuiles: [wmts(`${ES}/mapa-raster`, 'MTN', 'default', 'GoogleMapsCompatible', 'image/jpeg')], max: 17, credit: '<a href="https://www.ign.es">MTN CC-BY 4.0 ign.es</a>' },
  photo: { nom: 'Vue aérienne', detail: 'Photos IGN et PNOA', tuiles: ['aerien://{z}/{x}/{y}'], max: 17, credit: '<a href="https://www.ign.fr">© IGN</a>, <a href="https://www.ign.es">PNOA CC-BY 4.0 scne.es</a>' },
  hier: { nom: 'Satellite d’hier', detail: 'NASA, couleurs naturelles, vue large', max: 9, preparer: imageNasa, credit: 'Imagerie <a href="https://www.earthdata.nasa.gov/engage/open-data-services-software/earthdata-developer-portal/gibs-api">NASA GIBS / ESDIS</a>' },
  sentinel: { nom: 'Sentinel-2 récent', detail: 'Copernicus, 10 m, tous les 2 à 5 jours', min: 7, max: 14, preparer: imageSentinel, visible: () => !!etat.reglages.sentinel?.instance, credit: `Contient des données <a href="https://dataspace.copernicus.eu">Copernicus Sentinel</a> modifiées ${new Date().getFullYear()}` },
};
const dateFr = d => new Date(d + 'T12:00:00Z').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }), jourUtc = n => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
// NASA : l'image d'hier, avec repli sur un autre satellite, puis sur la veille. La date affichée est toujours celle de l'image.
const jourLocal = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
async function imageNasa() {
  for (const n of [1, 2]) for (const c of ['VIIRS_NOAA20', 'VIIRS_NOAA21', 'MODIS_Aqua']) { const u = `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/${c}_CorrectedReflectance_TrueColor/default/${jourLocal(n)}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
    if ((await fetch(u.replace('{z}/{y}/{x}', '8/94/128')).catch(() => null))?.ok) return { tuiles: [u], date: `Image NASA du ${dateFr(jourLocal(n))}${n > 1 ? ' (celle d’hier n’est pas encore prête)' : ''}`, zoom: 8.5 }; }
  throw new Error('NASA');
}
// Vraie raison d'un refus, d'après le code et le texte du service. « Quota épuisé » seulement s'il le dit.
export function raison(code, texte = '') {
  if (/insufficient (processing units|requests)|quota/i.test(texte)) return 'quota épuisé, d’après le service';
  if (code === 429 || /rate limit/i.test(texte)) return 'trop d’images demandées en peu de temps. Attends une minute, puis choisis à nouveau ce fond';
  if (code === 401 || code === 403) return `accès refusé par le service (code ${code})`;
  if (code >= 500) return `service en panne (code ${code})`;
  if (code) return `demande refusée par le service (code ${code})`;
  return navigator.onLine === false ? 'pas de connexion internet' : 'le service ne répond pas';
}
const refus = async r => Object.assign(new Error(`Refus ${r.status}`), { status: r.status, texte: await r.text().catch(() => '') });
const annonceRetour = (nom, e) => avis(`${nom} : ${raison(e?.status, e?.texte)}. Retour au fond normal.`, true);
// Copernicus refuse plus de 1 500 m par pixel : tuiles de zoom 7 au minimum, soit un zoom de carte de 5,5.
const TUILE_MIN = 7, SEUIL = TUILE_MIN - 1.5, ZOOME = 'Zoome pour voir Sentinel-2', tropLoin = () => map.getZoom() < SEUIL;
// Courte attente avant chaque demande : les zooms seulement traversés ne consomment rien.
const VIDE = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
ml.addProtocol('sentinel', async (p, ctl) => {
  if (+p.url.match(/TILEMATRIX=(\d+)/)[1] < TUILE_MIN) return { data: VIDE.slice().buffer };
  await new Promise((ok, non) => { const arret = () => { clearTimeout(t); non(new DOMException('Annulé', 'AbortError')); }, t = setTimeout(() => { ctl.signal.removeEventListener('abort', arret); ok(); }, 350); if (ctl.signal.aborted) arret(); else ctl.signal.addEventListener('abort', arret, { once: true }); });
  const r = await fetch(p.url.replace('sentinel://', 'https://'), { signal: ctl.signal }); if (!r.ok) throw await refus(r); return { data: await r.arrayBuffer() };
});
// Sentinel-2 : mosaïque des 10 derniers jours, image la plus récente en premier, nuages compris.
const SH = 'https://sh.dataspace.copernicus.eu/ogc', plage = () => `${jourUtc(10)}/${jourUtc(0)}`;
async function dateSentinel() {
  const c = map.getCenter(), R = 6378137, x = c.lng * Math.PI / 180 * R, y = Math.log(Math.tan(Math.PI / 4 + c.lat * Math.PI / 360)) * R, q = new URLSearchParams({ SERVICE: 'WFS', VERSION: '2.0.0', REQUEST: 'GetFeature', TYPENAMES: 'DSS2', SRSNAME: 'EPSG:3857', BBOX: [x - 50, y - 50, x + 50, y + 50].map(Math.round).join(), TIME: plage(), MAXCC: '100', MAXFEATURES: '20', OUTPUTFORMAT: 'application/json' });
  const r = await fetch(`${SH}/wfs/${etat.reglages.sentinel.instance}?${q}`); if (!r.ok) throw await refus(r); const l = (await r.json()).features.map(f => f.properties.date).filter(Boolean).sort(); return l.at(-1) ?? null;
}
const texteSentinel = d => d ? `Image Sentinel-2 du ${dateFr(d)} au centre de la carte` : 'Aucune image Sentinel-2 depuis 10 jours au centre de la carte';
async function imageSentinel() {
  const { instance, couche } = etat.reglages.sentinel;
  return { date: tropLoin() ? ZOOME : texteSentinel(await dateSentinel()), zoom: 11, tuiles: [`${SH.replace('https', 'sentinel')}/wmts/${instance}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${encodeURIComponent(couche)}&TILEMATRIXSET=PopularWebMercator256&FORMAT=image/jpeg&TILEMATRIX={z}&TILECOL={x}&TILEROW={y}&TIME=${plage()}&MAXCC=100&PRIORITY=mostRecent&SHOWLOGO=false`] };
}

// Vue aérienne : photo française, complétée par la photo espagnole là où la française est vide (blanche).
const image = async (u, s) => { const r = await fetch(u, { signal: s }); return r.ok ? createImageBitmap(await r.blob()) : null; };
// Élargit le vide de 3 pixels pour effacer le liseré blanc au bord des photos.
function elargir(p) { for (let k = 0; k < 3; k++) { const v = new Uint8Array(65536); for (let i = 0; i < 65536; i++) v[i] = p[i * 4 + 3] ? 0 : 1; for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const i = y * 256 + x; if (!v[i] && ((x && v[i - 1]) || (x < 255 && v[i + 1]) || (y && v[i - 256]) || (y < 255 && v[i + 256]))) p[i * 4 + 3] = 0; } } }
ml.addProtocol('aerien', async (p, ctl) => {
  const [z, x, y] = p.url.replace('aerien://', '').split('/'), u = t => t.replace('{z}', z).replace('{x}', x).replace('{y}', y);
  const fr = await image(u(URL_FR), ctl.signal).catch(() => null);
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', { willReadFrequently: true });
  let trou = !fr, d; if (fr) { g.drawImage(fr, 0, 0); d = g.getImageData(0, 0, 256, 256); let n = 0; for (let i = 0; i < d.data.length; i += 4) if (d.data[i] > 250 && d.data[i + 1] > 250 && d.data[i + 2] > 250) { d.data[i + 3] = 0; n++; } trou = n > 300; if (trou) elargir(d.data); }
  if (trou) { const es = await image(u(URL_ES), ctl.signal).catch(() => null); if (es) { g.clearRect(0, 0, 256, 256); g.drawImage(es, 0, 0); if (d) { const t = document.createElement('canvas'); t.width = t.height = 256; t.getContext('2d').putImageData(d, 0, 0); g.drawImage(t, 0, 0); } } else if (!fr) throw new Error('Tuile absente'); }
  const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)); return { data: await b.arrayBuffer() };
});

const DPR = 2;
function rond(rayon, dessin) { const t = (rayon + 5) * 2, c = document.createElement('canvas'); c.width = c.height = t * DPR; const g = c.getContext('2d'); g.scale(DPR, DPR); g.translate(t / 2, t / 2); dessin(g, rayon); return g.getImageData(0, 0, t * DPR, t * DPR); }
const disque = (g, r, fond, bord, ep) => { g.save(); g.shadowColor = 'rgba(11,46,36,.35)'; g.shadowBlur = 5; g.shadowOffsetY = 1.5; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = fond; g.fill(); g.restore(); g.lineWidth = ep; g.strokeStyle = bord; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); };
const etoile = (g, r, coul) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.fillStyle = coul; g.fill(); g.lineJoin = 'round'; g.lineWidth = 1.5; g.strokeStyle = coul; g.stroke(); };

export let map; let pret, choisir = () => {}, fond = 'topo', relief = false, traceCourante = null, marqueurs = [], curseur, moi;
const points = filtre => ({ type: 'FeatureCollection', features: etat.sommets.filter(s => !filtre || s.departements.includes(filtre)).map(s => ({ type: 'Feature', geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] }, properties: { id: s.id, valide: etat.valides.has(s.id) ? 1 : 0 } })) });
const mobile = () => matchMedia('(max-width: 899px)').matches;
// Vue d'ensemble : tous les sommets, avec la place des pastilles, du titre et des boutons.
const limites = () => { const x = etat.sommets.map(s => s.longitude), y = etat.sommets.map(s => s.latitude); return [[Math.min(...x), Math.min(...y)], [Math.max(...x), Math.max(...y)]]; };
const margeGenerale = () => mobile() ? { top: 130, bottom: 60, left: 34, right: 88 } : { top: 60, bottom: 60, left: 50, right: 110 };

function ajouterCouches() {
  for (const [nom, f, b, e] of [['a-faire', '#fff', FORET, FORET], ['valide', ORANGE, '#fff', '#fff']]) {
    map.addImage(nom, rond(15, (g, r) => { disque(g, r, f, b, 2); etoile(g, 7, e); }), { pixelRatio: DPR });
    map.addImage(nom + '-choisi', rond(20, (g, r) => { disque(g, r, f, ALPAGE, 5); etoile(g, 9, e); }), { pixelRatio: DPR });
  }
  map.addSource('sommets', { type: 'geojson', data: points(), cluster: true, clusterRadius: 38, clusterMaxZoom: 12, clusterProperties: { faits: ['+', ['get', 'valide']] } });
  map.addSource('trace', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'trace-bord', type: 'line', source: 'trace', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 7, 'line-opacity': .9 } });
  map.addLayer({ id: 'trace', type: 'line', source: 'trace', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['coalesce', ['get', 'couleur'], ORANGE], 'line-width': 4 } });
  map.addLayer({ id: 'grappes', type: 'symbol', source: 'sommets', filter: ['has', 'point_count'], layout: { 'icon-image': ['concat', 'grappe-', ['get', 'point_count'], '-', ['get', 'faits']], 'icon-allow-overlap': true } });
  map.addLayer({ id: 'sommets', type: 'symbol', source: 'sommets', filter: ['!', ['has', 'point_count']], layout: { 'icon-image': ['case', ['==', ['get', 'valide'], 1], 'valide', 'a-faire'], 'icon-allow-overlap': true } });
  map.addSource('choisi', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  map.addLayer({ id: 'choisi', type: 'symbol', source: 'choisi', layout: { 'icon-image': ['case', ['==', ['get', 'valide'], 1], 'valide-choisi', 'a-faire-choisi'], 'icon-allow-overlap': true } });
  for (const c of ['grappes', 'sommets']) { map.on('mouseenter', c, () => { map.getCanvas().style.cursor = 'pointer'; }); map.on('mouseleave', c, () => { map.getCanvas().style.cursor = ''; }); }
  // zone de toucher élargie autour du doigt
  map.on('click', async e => {
    const { x, y } = e.point, t = 14, l = map.queryRenderedFeatures([[x - t, y - t], [x + t, y + t]], { layers: ['sommets', 'grappes'] }); if (!l.length) return;
    const pr = f => { const p = map.project(f.geometry.coordinates); return Math.hypot(p.x - x, p.y - y); }; const f = l.sort((a, b) => pr(a) - pr(b))[0];
    if (f.layer.id === 'sommets') return choisir(f.properties.id);
    const z = await map.getSource('sommets').getClusterExpansionZoom(f.properties.cluster_id); map.easeTo({ center: f.geometry.coordinates, zoom: Math.min(z + .4, 15) });
  });
}
// Au sud de 42,03° N, le Plan IGN détaillé est vide : on y affiche la carte espagnole.
const SUD = { type: 'raster', tiles: FONDS.espagne.tuiles, tileSize: 256, minzoom: 8, maxzoom: 17, bounds: [-4, 40, 5.5, 42.02], attribution: FONDS.espagne.credit };
const poserSud = () => { if (fond === 'plan' && !map.getSource('sud')) { map.addSource('sud', SUD); map.addLayer({ id: 'sud', type: 'raster', source: 'sud' }, 'trace-bord'); } else if (fond !== 'plan' && map.getSource('sud')) { map.removeLayer('sud'); map.removeSource('sud'); } };
const attributionFond = (k, tuiles = FONDS[k].tuiles) => ({ type: 'raster', tiles: tuiles, tileSize: 256, minzoom: FONDS[k].min ?? 0, maxzoom: FONDS[k].max, attribution: FONDS[k].credit });

export function creerCarte(surChoix) {
  choisir = surChoix;
  map = new ml.Map({ container: 'carte', bounds: limites(), fitBoundsOptions: { padding: margeGenerale() }, minZoom: 4.5, maxZoom: 17.5, maxPitch: 78, maxBounds: [[-12, 32], [14, 52]], attributionControl: false, dragRotate: true,
    locale: { 'NavigationControl.ZoomIn': 'Zoomer', 'NavigationControl.ZoomOut': 'Dézoomer', 'AttributionControl.ToggleAttribution': 'Afficher les sources de la carte', 'Map.Title': 'Carte' },
    style: { version: 8, sources: { fond: attributionFond('topo') }, layers: [{ id: 'arriere', type: 'background', paint: { 'background-color': '#DDE3D3' } }, { id: 'fond', type: 'raster', source: 'fond', paint: { 'raster-fade-duration': 150 } }] } });
  map.addControl(new ml.AttributionControl({ compact: true, customAttribution: 'Sommets © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }), 'bottom-right');
  map.addControl(new ml.ScaleControl({ unit: 'metric', maxWidth: 90 }), 'bottom-left');
  map.setMissingStyleImageResolver(id => {
    const m = id.match(/^grappe-(\d+)-(\d+)$/); if (!m || map.hasImage(id)) return; const n = +m[1], r = n < 10 ? 18 : n < 40 ? 22 : 26;
    map.addImage(id, rond(r, g => { disque(g, r, FORET, '#fff', 3); if (+m[2]) { g.beginPath(); g.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * m[2] / n); g.strokeStyle = ORANGE; g.lineWidth = 4; g.stroke(); } g.fillStyle = '#fff'; g.font = `700 ${r * .85}px Barlow, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 0, 1); }), { pixelRatio: DPR });
  });
  pret = new Promise(r => map.once('style.load', async () => { await document.fonts.load('700 18px Barlow').catch(() => {}); ajouterCouches(); poserSud(); r(); }));
  map.on('error', e => { if (e.error?.name === 'AbortError') return; if (e.sourceId === 'fond' || /relief/.test(e.sourceId ?? '')) { if (FONDS[fond].preparer && e.sourceId === 'fond') { if (++creerCarte.echecs >= 3 || [401, 403, 429].includes(e.error?.status)) { const n = FONDS[fond].nom; changerFond('topo'); annonceRetour(n, e.error); } } else if (fond === 'topo') { if (++creerCarte.echecs > 6) { changerFond('plan'); avis('OpenTopoMap ne répond pas : passage au Plan IGN.'); } } else if (++creerCarte.echecs > 3 && !creerCarte.averti) creerCarte.averti = avis('Fond de carte difficile à charger. Vérifie la connexion ou change de fond.'); } else console.warn(e.error); });
  // ferme l'encart des sources sur petit écran pour libérer la carte
  map.once('load', () => $('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
  map.on('moveend', majDate); map.on('zoom', () => { if (fond === 'sentinel' && tropLoin()) majDate(); }); boutons(); return pret;
}

function boutons() {
  poser($('#boutons-carte'), h`<button data-a="fonds" aria-label="Changer le fond de carte" aria-expanded="false">${icone('couches')}</button><button data-a="relief" aria-label="Passer en vue 3D" aria-pressed="false">3D</button>
    <button data-a="recentrer" aria-label="Recentrer la carte">${icone('cible')}</button><button data-a="moi" aria-label="Voir ma position">${icone('position')}</button><span class="zooms"><button data-a="plus" aria-label="Zoomer">${icone('plus')}</button><button data-a="moins" aria-label="Dézoomer">${icone('moins')}</button></span>`);
  $('#boutons-carte').onclick = e => { const a = e.target.closest('button')?.dataset.a; ({ fonds: menuFonds, relief: () => basculerRelief(), recentrer, moi: maPosition, plus: () => map.zoomIn(), moins: () => map.zoomOut() })[a]?.(); };
}
function menuFonds(ouvrir = $('#menu-fonds').hidden) {
  const m = $('#menu-fonds'); m.hidden = !ouvrir; $('[data-a=fonds]').setAttribute('aria-expanded', ouvrir); if (!ouvrir) return;
  poser(m, Object.entries(FONDS).filter(([, f]) => f.visible?.() ?? true).map(([k, f]) => h`<button data-f="${k}" aria-pressed="${k === fond}"><b>${f.nom}</b><small>${f.detail}</small></button>`));
  m.onclick = e => { const k = e.target.closest('button')?.dataset.f; if (k) { changerFond(k); menuFonds(false); } };
}
let demande = 0;
export function changerFond(k) {
  const n = ++demande; if (k === fond) return; if (!FONDS[k].preparer) return poserFond(k); avis('Recherche de l’image la plus récente…', true);
  return FONDS[k].preparer().then(p => { if (n !== demande) return; poserFond(k, p); if (map.getZoom() > (k === 'hier' ? 10 : 15)) map.easeTo({ zoom: p.zoom, ...(choisi ? { center: [choisi.longitude, choisi.latitude] } : {}) }); }).catch(e => { if (n !== demande) return; console.warn(e); if (fond !== 'topo') poserFond('topo'); annonceRetour(FONDS[k].nom, e); });
}
let dateVue = ''; const majDate = async () => { if (fond !== 'sentinel') return; const de = $('#date-image'); if (tropLoin()) { dateVue = ''; if (de.textContent !== ZOOME) de.textContent = ZOOME; return; } const c = map.getCenter(), k = `${c.lng.toFixed(1)},${c.lat.toFixed(1)}`; if (k === dateVue) return; dateVue = k; if (de.textContent === ZOOME) de.textContent = 'Recherche de la date de l’image…'; const d = await dateSentinel().catch(() => undefined); if (fond === 'sentinel' && k === dateVue) de.textContent = d === undefined ? 'Date de l’image non disponible' : texteSentinel(d); };
function poserFond(k, p) { fond = k; const de = $('#date-image'); de.hidden = !p; de.textContent = p?.date ?? ''; { const c = map.getCenter(); dateVue = p?.date === ZOOME ? '' : `${c.lng.toFixed(1)},${c.lat.toFixed(1)}`; } creerCarte.echecs = 0; creerCarte.averti = false; cacherAvis(); map.removeLayer('fond'); map.removeSource('fond'); if (map.getSource('dessous')) { map.removeLayer('dessous'); map.removeSource('dessous'); } if (k === 'sentinel') { map.addSource('dessous', attributionFond('topo')); map.addLayer({ id: 'dessous', type: 'raster', source: 'dessous', maxzoom: SEUIL }, 'trace-bord'); } map.addSource('fond', attributionFond(k, p?.tuiles)); map.addLayer({ id: 'fond', type: 'raster', source: 'fond', ...(k === 'sentinel' ? { minzoom: SEUIL } : {}), paint: { 'raster-fade-duration': 150 } }, 'trace-bord'); poserSud(); if (k === 'sentinel') majDate(); }

creerCarte.echecs = 0;
let fondAvant = 'topo';
export async function basculerRelief(actif = !relief, { cadrer = true } = {}) {
  await pret; if (actif === relief) return; relief = actif; const b = $('[data-a=relief]'); b.textContent = actif ? '2D' : '3D'; b.setAttribute('aria-pressed', actif); b.setAttribute('aria-label', actif ? 'Revenir en vue 2D' : 'Passer en vue 3D');
  if (actif) {
    if (!map.getSource('relief')) map.addSource('relief', { type: 'raster-dem', tiles: ['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'], encoding: 'terrarium', tileSize: 512, maxzoom: 14, attribution: '<a href="https://mapterhorn.com/attribution">Relief © Mapterhorn</a>' });
    fondAvant = fond; changerFond('photo'); map.setTerrain({ source: 'relief', exaggeration: 1 }); map.setPaintProperty('arriere', 'background-color', '#c9d8e2'); map.setSky({ 'sky-color': '#5b93c7', 'horizon-color': '#dfe9ef', 'fog-color': '#dfe9ef', 'sky-horizon-blend': .6, 'horizon-fog-blend': .6, 'fog-ground-blend': .85 });
    if (cadrer) cadrerRelief();
  } else { map.setTerrain(null); map.setPaintProperty('arriere', 'background-color', '#DDE3D3'); if (fond === 'photo') changerFond(fondAvant); map.easeTo({ pitch: 0, bearing: 0, duration: 600 }); if (cadrer) recentrer(); }
}
function cadrerRelief() {
  const c = choisi ? [choisi.longitude, choisi.latitude] : map.getCenter();
  if (traceCourante) { const b = map.cameraForBounds(traceCourante.bornes, { padding: 30 }); // regarde le sommet depuis le départ
    const [x0, y0] = traceCourante.points[0], [x1, y1] = choisi ? c : traceCourante.haut; const cap = Math.atan2((x1 - x0) * Math.cos(y0 * Math.PI / 180), y1 - y0) * 180 / Math.PI;
    map.easeTo({ center: b.center, zoom: b.zoom - (mobile() ? .7 : .1), pitch: 60, bearing: cap, duration: 1500 }); } else map.easeTo({ center: c, zoom: Math.max(map.getZoom(), choisi ? 13.3 : 11), pitch: 65, duration: 1500 });
}
let choisi = null;
export async function selectionner(s) { await pret; choisi = s; map.getSource('choisi').setData({ type: 'FeatureCollection', features: s ? [{ type: 'Feature', geometry: { type: 'Point', coordinates: [s.longitude, s.latitude] }, properties: { valide: etat.valides.has(s.id) ? 1 : 0 } }] : [] }); }
export function recentrer() {
  if (relief) return cadrerRelief(); const marge = document.body.classList.contains('vue-fiche') && mobile() ? { top: 125, bottom: 40, left: 35, right: 75 } : { top: 60, bottom: 60, left: 60, right: 90 };
  if (traceCourante) map.fitBounds(traceCourante.bornes, { padding: marge, maxZoom: 15, duration: 700 }); else if (choisi) map.easeTo({ center: [choisi.longitude, choisi.latitude], zoom: 13.6, duration: 700 }); else map.fitBounds(limites(), { padding: margeGenerale(), duration: 700 });
}
export async function afficherTrace(t, photos = [], surPhoto, zones = null) {
  await pret; for (const m of marqueurs) m.remove(); marqueurs = []; curseur?.remove(); curseur = null; traceCourante = null;
  map.getSource('trace').setData({ type: 'FeatureCollection', features: [] }); if (!t) return;
  const seg = []; let a = 0; for (const c of [...(t.coupures ?? []), t.points.length]) { if (c - a > 1) seg.push(t.points.slice(a, c).map(p => [p[0], p[1]])); a = c; }
  const b = new ml.LngLatBounds(); for (const p of t.points) b.extend([p[0], p[1]]); const haut = t.points.reduce((m, p) => (p[2] ?? 0) > (m[2] ?? 0) ? p : m);
  traceCourante = { bornes: b, points: t.points, haut }; map.getSource('trace').setData(zones ? { type: 'FeatureCollection', features: zones.map(z => ({ type: 'Feature', properties: { couleur: z.couleur }, geometry: { type: 'LineString', coordinates: z.points } })) } : { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: seg } });
  const dep = document.createElement('div'); dep.className = 'depart'; dep.title = 'Départ'; marqueurs.push(new ml.Marker({ element: dep }).setLngLat(t.points[0].slice(0, 2)).addTo(map));
  photos.forEach((p, i) => { if (p.lat == null) return; const e = document.createElement('button'); e.className = 'photo-carte'; e.setAttribute('aria-label', `Voir la photo ${i + 1}`); e.style.backgroundImage = `url("${p.petite}")`; e.onclick = ev => { ev.stopPropagation(); surPhoto?.(i); }; marqueurs.push(new ml.Marker({ element: e, anchor: 'bottom' }).setLngLat([p.lon, p.lat]).addTo(map)); });
}
export function pointer(p) { if (!p) { curseur?.remove(); curseur = null; return; } if (!curseur) { const e = document.createElement('div'); e.className = 'curseur'; curseur = new ml.Marker({ element: e }).setLngLat([p[0], p[1]]).addTo(map); } else curseur.setLngLat([p[0], p[1]]); }
// garde le point visible pendant la lecture
export function suivre(p) { const q = map.project([p[0], p[1]]), z = map.getContainer(), m = mobile() ? { h: 110, b: 40, g: 30, d: 75 } : { h: 90, b: 60, g: 40, d: 90 }; if (!map.isMoving() && (q.x < m.g || q.x > z.clientWidth - m.d || q.y < m.h || q.y > z.clientHeight - m.b)) map.easeTo({ center: [p[0], p[1]], duration: 500 }); }
let filtreCourant = ''; export async function filtrer(d = filtreCourant) { filtreCourant = d; await pret; map.getSource('sommets').setData(points(d)); if (!d) return; const l = etat.sommets.filter(s => s.departements.includes(d)); const b = new ml.LngLatBounds(); l.forEach(s => b.extend([s.longitude, s.latitude])); map.fitBounds(b, { padding: mobile() ? { top: 170, bottom: 60, left: 40, right: 70 } : 80, maxZoom: 12 }); }
export const enRelief = () => relief;
function maPosition() {
  if (!navigator.geolocation) return message('Position indisponible sur cet appareil.', true);
  navigator.geolocation.getCurrentPosition(({ coords: c }) => { if (c.longitude < -4 || c.longitude > 5.5 || c.latitude < 40.4 || c.latitude > 45) return message('Tu es en dehors de la carte des Pyrénées.'); if (!moi) { const e = document.createElement('div'); e.className = 'moi'; moi = new ml.Marker({ element: e }); } moi.setLngLat([c.longitude, c.latitude]).addTo(map); map.easeTo({ center: [c.longitude, c.latitude], zoom: Math.max(map.getZoom(), 13) }); }, () => message("Position refusée ou introuvable. Autorise la localisation dans les réglages.", true), { enableHighAccuracy: true, timeout: 12000 });
}
document.addEventListener('click', e => { if (!e.target.closest('#menu-fonds, [data-a=fonds]') && !$('#menu-fonds').hidden) menuFonds(false); });
export { $$ };
