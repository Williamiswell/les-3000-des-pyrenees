// Affichage du cardio d'une sortie : zones sur la trace, courbes, tableau par tranche de D+.
import { h, $, $$, poser, nb, km, metres } from './ui.js';
import { POURCENTS, zoneDe } from './cardio-calcul.js';
export const COULEURS = ['#E99C65', '#DD7534', '#C25612', '#8F3A0C', '#5A2205']; const UNIE = '#F07F2F', SANS = '#5E7F66';
const L = 400, H = 172, G = 48, D = 12, HT = 12, B = 26;

// Morceaux de trace de même couleur. Sans zones connues : une seule couleur.
export function morceaux(c) {
  const r = [], fin = new Set(c.coupures), coul = p => p[5] == null ? SANS : c.zones ? COULEURS[zoneDe(p[5], c.zones)] : UNIE; let m = null;
  c.points.forEach((p, i) => { const q = [p[0], p[1]], k = coul(p); if (m && !fin.has(i)) { m.points.push(q); if (m.couleur !== k) { m = { couleur: k, points: [q] }; r.push(m); } } else { m = { couleur: k, points: [q] }; r.push(m); } });
  return r.filter(x => x.points.length > 1);
}
const legende = c => { const trous = c.points.some(p => p[5] == null), z = c.zones, l = z?.limites.map(v => Math.ceil(v));
  const noms = z ? [0, 1, 2, 3, 4].map(i => z.source === 'montre' ? (i === 0 ? `< ${l[0]}` : i === 4 ? `≥ ${l[3]}` : `${l[i - 1]}-${l[i] - 1}`) : i === 0 ? `< ${POURCENTS[0]} %` : i === 4 ? `≥ ${POURCENTS[3]} %` : `${POURCENTS[i - 1]}-${POURCENTS[i]} %`) : [];
  return h`<ul class="zones">${noms.map((n, i) => h`<li><i style="background:${COULEURS[i]}"></i><b>Z${i + 1}</b> ${n}</li>`)}${trous ? h`<li><i style="background:${SANS}"></i>Sans mesure</li>` : ''}</ul>`; };

export function dessinerCardio(c) {
  const z = c.zones, monte = c.tranches.length > 0;
  return h`<section class="cardio"><dl class="chiffres quatre">${[[c.moyenne, 'FC moyenne'], [c.max, 'FC max'], [c.dplus == null ? '–' : '+' + metres(c.dplus), 'D+'], [km(c.distance), 'Distance']].map(([a, b]) => h`<div><dd>${a}</dd><dt>${b}</dt></div>`)}</dl>
    <div class="carte-cardio"><h2>Cardio sur la trace</h2>${legende(c)}<p class="sources">${z?.source === 'montre' ? 'Zones enregistrées par la montre, en battements par minute.' : z ? 'Zones en % de la FC max réglée.' : 'Zones à venir : la FC max n’est pas réglée. La trace garde une seule couleur.'}</p></div>
    <div class="carte-cardio"><h2>Évolution</h2>${monte ? h`<div class="bascule" role="group" aria-label="Axe des courbes"><button data-axe="km" aria-pressed="true">Selon la distance</button><button data-axe="dp" aria-pressed="false">Selon le D+</button></div>` : ''}<div class="lecteur"></div><div id="courbes"></div><p class="repere-texte" aria-live="off"></p></div>
    ${monte ? h`<div class="carte-cardio"><h2>Cardio par D+</h2><table class="tranches"><thead><tr><th scope="col">Tranche de D+</th><th scope="col">FC moy.</th><th scope="col">FC max</th></tr></thead><tbody>${c.tranches.map(t => { const k = zoneDe(t.moyenne, z); return h`<tr><td>${nb(t.de)} à ${nb(Math.round(t.a))} m</td><td>${k != null ? h`<i style="background:${COULEURS[k]}" title="Zone ${k + 1}"></i>` : ''}${t.moyenne ?? '–'}</td><td>${t.max ?? '–'}</td></tr>`; })}</tbody></table><p class="sources">Mesures en montée seulement : la descente n’ajoute pas de D+.</p></div>` : ''}</section>`;
}

const pasDe = (e, n, l) => l.find(s => e / s <= n) ?? l.at(-1);
function graphe(pts, X, xMax, v, { titre, unite, lo, hi, pas, aire, classe, axe, rompt }) {
  const Y = a => HT + (H - HT - B) * (1 - (a - lo) / (hi - lo)), px = axe === 'km' ? pasDe(xMax / 1000, 5, [.5, 1, 2, 5, 10, 20, 50]) * 1000 : pasDe(xMax, 5, [50, 100, 200, 250, 500, 1000, 2000]), gr = [], ab = [];
  for (let a = lo; a <= hi; a += pas) gr.push(a); for (let k = 0; k <= xMax; k += px) ab.push(k);
  let d = '', ouvert = false; pts.forEach((p, i) => { if (v(p) == null) { ouvert = false; return; } if (rompt?.(p, i)) ouvert = false; const s = `${X(p).toFixed(1)} ${Y(v(p)).toFixed(1)}`; d += ouvert ? `L${s}` : `M${s}h.01`; ouvert = true; });
  const connus = pts.filter(p => v(p) != null), surface = aire && connus.length > 1 ? connus.map((p, i) => `${i ? 'L' : 'M'}${X(p).toFixed(1)} ${Y(v(p)).toFixed(1)}`).join('') + `L${X(connus.at(-1)).toFixed(1)} ${H - B}L${X(connus[0]).toFixed(1)} ${H - B}Z` : '';
  return { Y, v, svg: h`<figure class="courbe ${classe}"><figcaption>${titre} (${unite})</figcaption><svg viewBox="0 0 ${L} ${H}" role="img" aria-label="${titre}">${gr.map(a => h`<line class="g" x1="${G}" x2="${L - D}" y1="${Y(a)}" y2="${Y(a)}"/><text x="${G - 7}" y="${Y(a) + 4}" text-anchor="end">${nb(a)}</text>`)}${ab.map((k, i) => h`<text x="${G + (L - G - D) * k / xMax}" y="${H - 7}" text-anchor="middle">${nb(axe === 'km' ? k / 1000 : k, axe === 'km' && px < 1000 ? 1 : 0)}${i ? '' : axe === 'km' ? ' km' : ' m'}</text>`)}${surface ? h`<path class="aire" d="${surface}"/>` : ''}<path class="trait" d="${d}"/><g class="lecture" hidden><line y1="${HT}" y2="${H - B}"/><circle r="5"/></g></svg></figure>` };
}
export function animerCardio(racine, c, surPoint, libre = () => true) {
  const zone = $('#courbes', racine), txt = $('.repere-texte', racine), coup = new Set(c.coupures); let axe = 'km', choisi = null, aller = () => {};
  const tracer = () => {
    const dp = axe === 'dp', pts = dp ? c.points.filter(p => p[6]) : c.points, xi = dp ? 4 : 3, xMax = (dp ? c.tranches.at(-1).a : c.points.at(-1)[3]) || 1, X = p => G + (L - G - D) * Math.min(1, p[xi] / xMax);
    const rang = new Map(c.points.map((p, i) => [p, i])), rompt = p => coup.has(rang.get(p)), saut = (p, i) => i && (rompt(p) || (dp && p[3] - pts[i - 1][3] > 150));
    const bornes = (l, cand) => { const a = Math.min(...l), b = Math.max(...l), pas = pasDe(b - a || 1, 3, cand); const lo = Math.floor(a / pas) * pas; return { lo, hi: Math.max(lo + pas, Math.ceil(b / pas) * pas), pas }; };
    const alt = pts.map(p => p[2]).filter(x => x != null), fc = c.points.map(p => p[5]).filter(x => x != null), g = [];
    if (alt.length > 1) g.push(graphe(pts, X, xMax, p => p[2], { titre: 'Altitude', unite: 'm', ...bornes(alt, [50, 100, 200, 250, 500, 1000]), aire: true, classe: 'alt', axe }));
    g.push(graphe(pts, X, xMax, p => p[5], { titre: 'Fréquence cardiaque', unite: 'bpm', ...bornes(fc, [10, 20, 30, 40, 50]), classe: 'fc', axe, rompt: saut }));
    poser(zone, h`${g.map(x => x.svg)}${dp ? h`<p class="sources">La descente n’apparaît pas ici : elle est dans la vue distance.</p>` : ''}`);
    const svgs = $$('svg', zone);
    const montrer = (p, muet = false) => { choisi = p; svgs.forEach((s, k) => { const l = $('.lecture', s), v = g[k].v(p), x = X(p); l.removeAttribute('hidden'); const li = $('line', l), ce = $('circle', l); li.setAttribute('x1', x); li.setAttribute('x2', x); ce.style.display = v == null ? 'none' : ''; if (v != null) { ce.setAttribute('cx', x); ce.setAttribute('cy', g[k].Y(v)); } });
      poser(txt, h`<b>Au repère :</b> km ${nb(p[3] / 1000, 1)}${p[4] != null ? ` · D+ ${metres(p[4])}` : ''}${p[2] != null ? ` · ${metres(Math.round(p[2]))}` : ''} · ${p[5] == null ? 'FC non mesurée' : `${p[5]} bpm`}`); if (!muet) surPoint(p); };
    aller = d => { let a = 0, b = pts.length - 1; while (a < b) { const m = (a + b) >> 1; if (pts[m][3] < d) a = m + 1; else b = m; } montrer(pts[a], true); };
    const lire = e => { if (e.type === 'pointermove' && !e.buttons && !libre()) return; const r = e.currentTarget.getBoundingClientRect(), v = ((e.clientX - r.left) * L / r.width - G) / (L - G - D) * xMax; let a = 0, b = pts.length - 1; while (a < b) { const m = (a + b) >> 1; if (pts[m][xi] < v) a = m + 1; else b = m; } montrer(pts[a]); };
    for (const s of svgs) { s.addEventListener('pointerdown', lire); s.addEventListener('pointermove', lire); }
    if (choisi && pts.includes(choisi)) montrer(choisi); else { choisi = null; surPoint(null); txt.textContent = 'Touche une courbe pour lire les valeurs.'; }
  };
  $$('[data-axe]', racine).forEach(b => { b.onclick = () => { axe = b.dataset.axe; $$('[data-axe]', racine).forEach(x => x.setAttribute('aria-pressed', x === b)); tracer(); }; }); tracer();
  return { montrer(d) { if (axe !== 'km') $('[data-axe=km]', racine).click(); aller(d); } };
}
