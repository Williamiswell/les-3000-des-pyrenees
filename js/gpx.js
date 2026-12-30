// Lecture, calculs et contrôles des traces. Utilisé par le site ET par l'outil PC (Node).
const RT = 6371008.8, RAD = Math.PI / 180;
export const SEUIL_SOMMET = 50; // mètres

export function distance(a, b) {
  const dl = (b.lat - a.lat) * RAD, dn = (b.lon - a.lon) * RAD;
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dn / 2) ** 2;
  return 2 * RT * Math.asin(Math.min(1, Math.sqrt(h)));
}

const texte = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').trim();
const balise = (xml, nom) => { const m = xml.match(new RegExp(`<(?:\\w+:)?${nom}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:\\w+:)?${nom}>`)); return m ? texte(m[1]) : null; };

export function lireGPX(xml) {
  if (typeof xml !== 'string' || !/<(?:\w+:)?gpx[\s>]/i.test(xml)) throw new Error("Ce fichier n'est pas un GPX lisible.");
  const segments = [];
  const lirePoints = (bloc, nom) => {
    const pts = [];
    const re = new RegExp(`<(?:\\w+:)?${nom}\\s([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${nom}>)`, 'g');
    for (const m of bloc.matchAll(re)) {
      const lat = parseFloat(m[1].match(/\blat\s*=\s*["']([^"']+)/)?.[1]), lon = parseFloat(m[1].match(/\blon\s*=\s*["']([^"']+)/)?.[1]);
      if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) continue;
      const ele = m[2] ? parseFloat(balise(m[2], 'ele')) : NaN, t = m[2] ? Date.parse(balise(m[2], 'time') ?? '') : NaN;
      const fc = m[2]?.includes('hr>') ? parseFloat(balise(m[2], 'hr')) : NaN;
      pts.push({ lat, lon, ele: Number.isFinite(ele) ? ele : null, t: Number.isFinite(t) ? t : null, ...(fc >= 25 && fc <= 250 ? { fc: Math.round(fc) } : {}) });
    }
    return pts;
  };
  for (const m of xml.matchAll(/<(?:\w+:)?trkseg(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?trkseg>/g)) { const p = lirePoints(m[1], 'trkpt'); if (p.length) segments.push(p); }
  if (!segments.length) { const p = lirePoints(xml, 'rtept'); if (p.length) segments.push(p); }
  if (segments.reduce((n, s) => n + s.length, 0) < 2) throw new Error('Ce fichier ne contient pas de trace (aucun point).');
  const trk = xml.match(/<(?:\w+:)?(?:trk|rte)(?:\s[^>]*)?>([\s\S]*?)<(?:\w+:)?(?:trkseg|rtept)/)?.[1] ?? '';
  return { nom: balise(trk, 'name'), type: balise(trk, 'type'), segments, points: segments.flat() };
}

// Altitudes lissées puis cumul avec seuil : évite de compter le bruit du capteur comme du dénivelé.
function altitudesLissees(pts, cumul) {
  const r = new Array(pts.length).fill(null); let i0 = 0, i1 = 0, s = 0, n = 0;
  for (let i = 0; i < pts.length; i++) {
    while (i1 < pts.length && cumul[i1] <= cumul[i] + 15) { if (pts[i1].ele != null) { s += pts[i1].ele; n++; } i1++; }
    while (cumul[i0] < cumul[i] - 15) { if (pts[i0].ele != null) { s -= pts[i0].ele; n--; } i0++; }
    r[i] = n ? s / n : null;
  }
  return r;
}
export const SEUIL_DENIVELE = 3;

export function calculer(trace) {
  const pts = trace.points, cumul = [0];
  const debuts = new Set(); { let k = 0; for (const s of trace.segments) { debuts.add(k); k += s.length; } }
  let mouv = 0, vMax = 0, trou = 0;
  for (let i = 1; i < pts.length; i++) {
    const d = distance(pts[i - 1], pts[i]), dt = pts[i].t != null && pts[i - 1].t != null ? (pts[i].t - pts[i - 1].t) / 1000 : null;
    cumul.push(cumul[i - 1] + d);
    if (d > trou) trou = d;
    if (dt > 0 && dt <= 60 && d / dt >= 0.2 && !debuts.has(i)) mouv += dt;
  }
  // vitesse mesurée sur 30 s au moins, pour ignorer les sauts d'un seul point
  for (let i = 0, j = 0; j < pts.length; j++) {
    if (pts[j].t == null || pts[i].t == null) { i = j; continue; }
    while (i + 1 < j && pts[j].t - pts[i + 1].t >= 30000) i++;
    const dt = (pts[j].t - pts[i].t) / 1000; if (dt >= 30) vMax = Math.max(vMax, (cumul[j] - cumul[i]) / dt * 3.6);
  }
  const alt = altitudesLissees(pts, cumul);
  let dp = 0, dm = 0, ref = null, iRef = 0, hautes = null, basses = null;
  const mc = new Array(pts.length).fill(0), active = new Uint8Array(pts.length); // D+ cumulé et points de montée
  for (let i = 0; i < pts.length; i++) {
    const e = pts[i].ele; if (e != null) { if (hautes == null || e > hautes) hautes = e; if (basses == null || e < basses) basses = e; }
    mc[i] = dp; const a = alt[i]; if (a == null) continue; if (ref == null) { ref = a; iRef = i; continue; }
    if (a - ref >= SEUIL_DENIVELE) { for (let k = iRef + 1; k <= i; k++) { active[k] = 1; mc[k] = dp + (a - ref) * (k - iRef) / (i - iRef); } dp += a - ref; ref = a; iRef = i; } else if (ref - a >= SEUIL_DENIVELE) { dm += ref - a; ref = a; iRef = i; }
  }
  const ts = pts.filter(p => p.t != null), avecTemps = ts.length > pts.length * .9;
  const sansAlt = pts.filter(p => p.ele == null).length / pts.length;
  return {
    cumul, alt, montee: hautes == null ? null : { cumul: mc, active }, stats: {
      distance: Math.round(cumul.at(-1)), dplus: hautes == null ? null : Math.round(dp), dmoins: hautes == null ? null : Math.round(dm),
      altMax: hautes == null ? null : Math.round(hautes), altMin: basses == null ? null : Math.round(basses),
      dureeTotale: avecTemps ? Math.round((ts.at(-1).t - ts[0].t) / 1000) : null, dureeMouvement: avecTemps ? Math.round(mouv) : null,
      debut: avecTemps ? new Date(ts[0].t).toISOString() : null, boucle: distance(pts[0], pts.at(-1)) < 300,
    }, qualite: { plusGrandTrou: Math.round(trou), vitesseMax: Math.round(vMax), sansAltitude: sansAlt },
  };
}

export const estimerDuree = (stats, reglages) => Math.round((stats.distance / 1000 / reglages.vitesse + (stats.dplus ?? 0) / reglages.montee) * 3600);

// Plus courte distance entre un point et la trace (segments compris), avec la position le long de la trace.
export function distanceTrace(trace, cumul, p) {
  const ky = RT * RAD, kx = ky * Math.cos(p.lat * RAD); let best = Infinity, km = 0, k = 0;
  for (const s of trace.segments) {
    for (let i = 0; i < s.length; i++, k++) {
      const x = (s[i].lon - p.lon) * kx, y = (s[i].lat - p.lat) * ky; let d = Math.hypot(x, y), t = 0;
      if (i + 1 < s.length && d < best + 5000) {
        const X = (s[i + 1].lon - p.lon) * kx - x, Y = (s[i + 1].lat - p.lat) * ky - y, L = X * X + Y * Y;
        if (L) { t = Math.max(0, Math.min(1, -(x * X + y * Y) / L)); d = Math.hypot(x + t * X, y + t * Y); }
      }
      if (d < best) { best = d; km = cumul[k] + t * ((cumul[k + 1] ?? cumul[k]) - cumul[k]); }
    }
  }
  return { distance: best, position: km };
}

export function sommetsAtteints(trace, cumul, sommets, seuil = SEUIL_SOMMET) {
  let a = 90, b = -90, c = 180, d = -180; for (const p of trace.points) { a = Math.min(a, p.lat); b = Math.max(b, p.lat); c = Math.min(c, p.lon); d = Math.max(d, p.lon); }
  return sommets.filter(s => s.latitude > a - .002 && s.latitude < b + .002 && s.longitude > c - .003 && s.longitude < d + .003)
    .map(s => ({ id: s.id, nom: s.nom, ...distanceTrace(trace, cumul, { lat: s.latitude, lon: s.longitude }) }))
    .filter(r => r.distance <= seuil).sort((x, y) => x.position - y.position);
}

// Contrôles du cahier des charges. genre : 'parcours' ou 'sortie'.
export function controler(trace, calc, { genre, activite, sommet = null, ancien = null }) {
  const refus = [], alertes = [], { stats, qualite } = calc;
  if (genre === 'parcours' && sommet) {
    const p = { lat: sommet.latitude, lon: sommet.longitude }, d = distanceTrace(trace, calc.cumul, p).distance;
    if (d > SEUIL_SOMMET) refus.push(`Le parcours passe à ${Math.round(d)} m de ${sommet.nom} (50 m maximum).`);
    const dep = distance(trace.points[0], p); if (dep > 20000) alertes.push(`Le départ est à ${Math.round(dep / 1000)} km du sommet.`);
  }
  if (stats.altMax == null) alertes.push("Le fichier ne contient pas d'altitude : profil et dénivelé impossibles.");
  else if (qualite.sansAltitude > .05) alertes.push(`Altitude absente sur ${Math.round(qualite.sansAltitude * 100)} % des points.`);
  if (qualite.plusGrandTrou > 300) alertes.push(`Trou de ${qualite.plusGrandTrou} m dans la trace.`);
  const vLim = { rando: 15, trail: 25, course: 30, ski: 90, vtt: 90, velo: 110 }[activite] ?? 30;
  if (qualite.vitesseMax > vLim) alertes.push(`Vitesse impossible pour cette activité : ${qualite.vitesseMax} km/h.`);
  if (ancien) for (const [c, n] of [['distance', 'La distance'], ['dplus', 'Le D+']])
    if (ancien[c] && stats[c] != null && Math.abs(stats[c] - ancien[c]) / ancien[c] > .3) alertes.push(`${n} change de plus de 30 % par rapport à la version précédente.`);
  return { refus, alertes };
}

// Trace légère pour l'affichage : [lon, lat, altitude, distance (m), secondes depuis le départ]
export function traceLegere(trace, cumul, tolerance = 2.5) {
  const pts = trace.points, garde = new Uint8Array(pts.length), t0 = pts.find(p => p.t != null)?.t;
  const alt = altitudesLissees(pts, cumul), ky = RT * RAD, kx = ky * Math.cos(pts[0].lat * RAD);
  let k = 0;
  for (const s of trace.segments) {
    const pile = [[k, k + s.length - 1]]; garde[k] = garde[k + s.length - 1] = 1;
    while (pile.length) {
      const [a, b] = pile.pop(); if (b - a < 2) continue;
      const X = (pts[b].lon - pts[a].lon) * kx, Y = (pts[b].lat - pts[a].lat) * ky, L = X * X + Y * Y; let m = -1, im = a;
      for (let i = a + 1; i < b; i++) {
        const x = (pts[i].lon - pts[a].lon) * kx, y = (pts[i].lat - pts[a].lat) * ky, t = L ? Math.max(0, Math.min(1, (x * X + y * Y) / L)) : 0;
        const f = (cumul[i] - cumul[a]) / ((cumul[b] - cumul[a]) || 1), dz = alt[i] != null && alt[a] != null && alt[b] != null ? Math.abs(alt[i] - alt[a] - f * (alt[b] - alt[a])) : 0;
        const d = Math.max(Math.hypot(x - t * X, y - t * Y), dz / 1.5); if (d > m) { m = d; im = i; }
      }
      if (m > tolerance || cumul[b] - cumul[a] > 400) { garde[im] = 1; pile.push([a, im], [im, b]); }
    }
    k += s.length;
  }
  const points = [], coupures = []; let n = 0; k = 0;
  for (const s of trace.segments) { if (k) coupures.push(n); for (let i = 0; i < s.length; i++, k++) if (garde[k]) { n++; const p = pts[k]; points.push([+p.lon.toFixed(6), +p.lat.toFixed(6), alt[k] == null ? null : +alt[k].toFixed(1), Math.round(cumul[k]), p.t == null ? null : Math.round((p.t - t0) / 1000)]); } }
  return { points, coupures };
}

const x = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c]));
// GPX nettoyé : positions, altitudes et heures seulement (ni fréquence cardiaque, ni appareil).
export function ecrireGPX(trace, { nom, source = null }) {
  const seg = trace.segments.map(s => '<trkseg>\n' + s.map(p => `<trkpt lat="${+p.lat.toFixed(6)}" lon="${+p.lon.toFixed(6)}">${p.ele != null ? `<ele>${+p.ele.toFixed(1)}</ele>` : ''}${p.t != null ? `<time>${new Date(p.t).toISOString().replace('.000', '')}</time>` : ''}</trkpt>`).join('\n') + '\n</trkseg>').join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Les 3000 des Pyrénées" xmlns="http://www.topografix.com/GPX/1/1">\n${source ? `<metadata><desc>${x(source)}</desc></metadata>\n` : ''}<trk><name>${x(nom)}</name>\n${seg}\n</trk>\n</gpx>\n`;
}

// Position sur la trace à une heure donnée (ms UTC), interpolée. null si hors de la sortie (marge de 5 min).
export function positionALHeure(trace, cumul, t) {
  const p = trace.points; let a = -1, b = -1;
  for (let i = 0; i < p.length; i++) { if (p[i].t == null) continue; if (p[i].t <= t) a = i; else { b = i; break; } }
  if (a < 0) return b >= 0 && p[b].t - t <= 300000 ? { ...p[b], position: cumul[b] } : null;
  if (b < 0) return t - p[a].t <= 300000 ? { ...p[a], position: cumul[a] } : null;
  const f = (t - p[a].t) / (p[b].t - p[a].t), m = (u, v) => u + (v - u) * f;
  return { lat: m(p[a].lat, p[b].lat), lon: m(p[a].lon, p[b].lon), ele: p[a].ele != null && p[b].ele != null ? m(p[a].ele, p[b].ele) : null, position: m(cumul[a], cumul[b]) };
}
