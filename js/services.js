// Services extérieurs : météo meteoblue, météo passée Open-Meteo, balisage, neige vue du ciel, heatmap Strava.
import { h, nb, metres, icone } from './ui.js';
const lieu = s => `${s.latitude.toFixed(3)}N${s.longitude < 0 ? `${(-s.longitude).toFixed(3)}W` : `${s.longitude.toFixed(3)}E`}${Math.round(s.altitude)}_Europe%2F${s.pays[0] === 'France' ? 'Paris' : s.pays[0] === 'Andorre' ? 'Andorra' : 'Madrid'}`;
const MB = 'https://www.meteoblue.com/fr/meteo';
// Adresses produites par le configurateur meteoblue : ses conditions interdisent de les transformer et de retirer le lien.
export const widgetJours = s => `${MB}/widget/daily/${lieu(s)}?geoloc=fixed&tempunit=CELSIUS&windunit=KILOMETER_PER_HOUR&precipunit=MILLIMETER&days=5&coloured=coloured&pictoicon=1&maxtemperature=1&mintemperature=1&windspeed=1&windgust=1&winddirection=1&uv=0&humidity=0&precipitation=1&precipitationprobability=1&spot=1&pressure=0&layout=light`;
export const widgetCartes = s => `${MB}/cartes/widget/${lieu(s)}?windAnimation=1&gust=0&satellite=0&cloudsAndPrecipitation=1&temperature=0&sunshine=0&extremeForecastIndex=0&geoloc=fixed&tempunit=C&lengthunit=metric&windunit=km%252Fh&zoom=8&autowidth=auto`;
const lien = s => h`<a href="${MB}/semaine/${lieu(s)}" target="_blank" rel="noopener">meteoblue</a>`;
const NEIGE = 'COPERNICUS_CLMS_WSI_FRACTIONAL-SNOW-COVER_EUROPE_UTM_20M_DAILY_V2';
export const urlNeige = s => `https://browser.dataspace.copernicus.eu/?zoom=13&lat=${s.latitude}&lng=${s.longitude}&themeId=DEFAULT-THEME&datasetId=${NEIGE}&layerId=1_FSCOG&dateMode=SINGLE&clmsSelectedPath=${NEIGE}&clmsSelectedCollection=${NEIGE}`;
export const urlHeatmap = s => `https://www.strava.com/maps/global-heatmap?sport=All&style=dark&terrain=false#13/${s.latitude}/${s.longitude}`;
const externe = (u, ic, t) => h`<a class="btn secondaire" href="${u}" target="_blank" rel="noopener noreferrer">${icone(ic)} ${t}</a>`;
export const boutonHeatmap = s => h`<div class="externe">${externe(urlHeatmap(s), 'lien', 'Voir la heatmap Strava')}<p class="sources">S’ouvre sur le site de Strava, qui demande un compte pour la heatmap.</p></div>`;
export const ongletMeteo = s => h`<h2>Prévisions au sommet</h2><iframe class="mb-jours" title="Prévisions meteoblue pour ${s.nom}" src="${widgetJours(s)}" loading="lazy" scrolling="no" frameborder="0"></iframe><p class="sources">Prévisions ${lien(s)} calculées pour les coordonnées du sommet et ${metres(s.altitude)}.</p>
  <h2>Cartes animées</h2><div id="mb-cartes"><button class="btn secondaire" id="ouvrir-cartes">${icone('couches')} Ouvrir les cartes : nuages, pluie et vent</button></div><p class="sources">Cartes ${lien(s)}, chargées seulement si tu les ouvres.</p>
  <h2>Neige</h2>${externe(urlNeige(s), 'photo', 'Neige vue du ciel')}<p class="sources">Ouvre Copernicus Browser sur le sommet, couche « Fractional Snow Cover » (service Copernicus Land, image la plus récente). Si une fenêtre d’accueil s’affiche, choisis « Use anonymously ». Les nuages cachent la neige.</p>`;
export const cadreCartes = s => h`<iframe class="mb-cartes" title="Cartes météo animées meteoblue autour de ${s.nom}" src="${widgetCartes(s)}" frameborder="0" scrolling="no"></iframe>`;

/* ---- Météo passée d'une sortie ---- */
const deg = v => v == null ? '–' : `${nb(Math.round(v)).replace('-', '−')} °C`, vit = v => v == null ? '–' : `${nb(Math.round(v))} km/h`, qte = (v, u) => v == null ? '–' : `${nb(v, v && v < 10 ? 1 : 0)} ${u}`, heure = t => new Date(t).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
const auPassage = l => l.heures.reduce((m, x) => Math.abs(Date.parse(x.t) - Date.parse(l.passage)) < Math.abs(Date.parse(m.t) - Date.parse(l.passage)) ? x : m);
const OM = h`<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a> (CC BY 4.0)`;
export function meteoCourte(m) { const l = m?.lieux.at(-1); if (!l) return null; const e = auPassage(l); return h`<small class="meteo-courte">Au plus haut : ${deg(e.temperature)}, ressenti ${deg(e.ressenti)}, vent ${vit(e.vent)}, rafales ${vit(e.rafales)}</small>`; }
export const mentionMeteo = h`<p class="sources">Météo des sorties : estimation par modèle, pas une mesure. Source : ${OM}.</p>`;
export function blocMeteo(m) {
  if (!m) return ''; const L = [['temperature', 'Température', deg], ['ressenti', 'Ressenti', deg], ['vent', 'Vent', vit], ['rafales', 'Rafales', vit], ['pluie', 'Pluie', v => qte(v, 'mm')], ['neige', 'Neige', v => qte(v, 'cm')], ['nuages', 'Nuages', v => qte(v, '%')]];
  return h`<section class="meteo-sortie"><h2>Météo du jour</h2><table class="meteo"><thead><tr><th></th>${m.lieux.map(l => h`<th scope="col">${l.nom}<small>${l.altitude != null ? `${metres(l.altitude)}, ` : ''}${heure(l.passage)}</small></th>`)}</tr></thead><tbody>${L.map(([k, n, f]) => h`<tr><th scope="row">${n}</th>${m.lieux.map(l => h`<td>${f(auPassage(l)[k])}</td>`)}</tr>`)}</tbody></table>
    <details><summary>Heure par heure</summary>${m.lieux.map(l => h`<h3>${l.nom}</h3><div class="defile"><table class="meteo heures"><thead><tr><th scope="col">Heure</th><th scope="col">Temp.</th><th scope="col">Ressenti</th><th scope="col">Vent</th><th scope="col">Rafales</th><th scope="col">Pluie</th><th scope="col">Neige</th><th scope="col">Nuages</th></tr></thead><tbody>${l.heures.map(e => h`<tr><th scope="row">${heure(e.t)}</th>${L.map(([k, , f]) => h`<td>${f(e[k])}</td>`)}</tr>`)}</tbody></table></div>`)}</details>
    <p class="sources"><b>Estimation par modèle</b>, pas une mesure. Source : ${OM}, relevé le ${new Date(m.releve).toLocaleDateString('fr-FR')}.</p></section>`;
}

/* ---- Balisage d'un parcours ---- */
const TEINTES = { blanc: '#fff', rouge: '#C8322B', jaune: '#F4C81E', vert: '#2E8B4A', bleu: '#2B63B8', noir: '#222', orange: '#F07F2F', marron: '#7A4B2A', violet: '#7B4BA0', gris: '#999' };
const marque = c => h`<i class="trait-balise" aria-hidden="true" style="background:linear-gradient(${c.map((k, i) => `${TEINTES[k]} ${i * 100 / c.length}% ${(i + 1) * 100 / c.length}%`).join(',')})"></i>`;
export function blocBalisage(p) {
  const l = p.balisage; if (!l?.length) return h`<section class="balisage-reel"><h2>Balisage</h2><p>Balisage à venir.</p></section>`;
  return h`<section class="balisage-reel"><h2>Balisage</h2><ol>${l.map(x => h`<li><b class="kms">km ${nb(x.de, 1)} à ${nb(x.a, 1)}</b><div>${x.balises.length ? x.balises.map(b => h`<p>${marque(b.couleurs)}<span><b>${b.nom}</b> ${b.type === 'GR' ? '' : `${b.type}, `}${b.couleurs.length > 1 ? `${b.couleurs.slice(0, -1).join(', ')} et ${b.couleurs.at(-1)}` : b.couleurs[0]}</span></p>`) : h`<p class="sans">Hors sentier balisé ou non renseigné</p>`}</div></li>`)}</ol><p class="sources">${p.type === 'aller-retour' ? 'Balisage de l’aller ; le retour suit le même chemin. ' : ''}Source : itinéraires balisés © contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>. Les marques sur le terrain peuvent différer.</p></section>`;
}

/* ---- Origine, date et dernier passage d'un parcours ---- */
const jourFr = d => new Date(d.length > 10 ? d : `${d}T12:00:00Z`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
const sur = u => /^https?:\/\//i.test(u ?? '') ? u : null, vers = (u, t) => sur(u) ? h`<a href="${u}" target="_blank" rel="noopener">${t}</a>` : t;
const ORIGINES = { camptocamp: 'Camptocamp', osm: 'Calculé à partir d’OpenStreetMap', garmin: 'Ma sortie Garmin', fichier: 'Fichier ajouté à la main' };
export function blocOrigine(p) {
  const s = p.source ?? {}, i = p.infos ?? {}, t = i.trace, nom = ORIGINES[s.type] ?? s.nom ?? 'Non renseignée', auto = s.type === 'osm' || s.type === 'camptocamp';
  const l = [i.sortie && { date: i.sortie.date, lien: h`<a href="#/sortie/${i.sortie.id}">ma sortie</a>` }, i.camptocamp && { date: i.camptocamp.date, lien: h`${vers(`https://www.camptocamp.org/outings/${i.camptocamp.id}`, 'sortie publiée sur Camptocamp')}${i.camptocamp.activite ? ` (${i.camptocamp.activite})` : ''}` }].filter(Boolean).sort((a, b) => b.date.slice(0, 10).localeCompare(a.date.slice(0, 10)))[0];
  return h`<section class="origine"><h2>Origine et passages</h2><dl class="infos"><div><dt>Origine du tracé</dt><dd>${auto ? vers(s.url, nom) : nom}${!auto && (sur(s.url) || (s.nom && s.nom !== nom && s.nom !== 'Mon fichier')) ? h`<small>${vers(s.url, s.nom)}</small>` : ''}<small>Licence : ${s.licence ? vers(s.licenceUrl, s.licence) : 'non renseignée'}</small></dd></div>
    <div><dt>Date de création du tracé</dt><dd>${t?.date ? `${t.type === 'calcul' ? 'calculé le ' : s.type === 'camptocamp' ? 'mis en ligne le ' : ''}${jourFr(t.date)}` : 'non renseignée'}</dd></div>
    <div><dt>Dernier passage signalé</dt><dd>${l ? h`${jourFr(l.date)}<small>${l.lien}</small>` : 'aucun passage connu'}</dd></div></dl>
    <p class="sources">${s.type === 'osm' ? '© contributeurs OpenStreetMap ; altitudes Mapterhorn. ' : s.type === 'camptocamp' ? 'Tracé des contributeurs de Camptocamp ; altitudes recalculées avec Mapterhorn. ' : ''}${i.maj ? `Informations mises à jour le ${jourFr(i.maj)}.` : 'Date de mise à jour non renseignée.'}</p></section>`;
}
