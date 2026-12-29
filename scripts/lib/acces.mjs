// Contrôle de l'accès en voiture ordinaire à chaque parking : on remonte la route OpenStreetMap jusqu'au réseau principal.
const cl = p => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`, D = (a, b) => Math.hypot((a.lat - b.lat) * 111195, (a.lon - b.lon) * 111195 * Math.cos((a.lat + b.lat) * Math.PI / 360));
const ROUTE = /^(trunk|primary|secondary|tertiary|unclassified|residential|living_street|service|road)(_link)?$/, PRINCIPALE = /^(trunk|primary|secondary)(_link)?$/;
const libre = v => v == null || /^(yes|permissive|designated|public|destination|customers)$/.test(v);
// Défauts d'un tronçon. « interdit » et « piste » excluent le parking ; les autres sont signalés.
export function defauts(t) {
  const r = []; if (t.highway === 'track') r.push('piste');
  if (/unpaved|gravel|ground|dirt|earth|compacted|pebble|grass|rock|sand|mud/.test(t.surface ?? '') || /grade[2-5]/.test(t.tracktype ?? '') || /very_bad|horrible|impassable/.test(t.smoothness ?? '')) r.push('piste');
  const m = [t.motorcar, t.motor_vehicle, t.vehicle, t.access].find(v => v != null); if (!libre(m)) r.push('interdit');
  if (Object.keys(t).some(k => /^(motorcar|motor_vehicle|vehicle|access):conditional$/.test(k))) r.push('horaires'); if ((t.toll ?? 'no') !== 'no' || t['toll:conditional']) r.push('péage');
  if (/service|unclassified|road/.test(t.highway) && !t.surface && !/^(D|N|A|HU|CG|C|L|LV|GI|GIV) ?-?\d/.test(t.ref ?? '')) r.push('revêtement'); return r;
}
class Tas { constructor() { this.a = []; } push(x) { const a = this.a; let i = a.push(x) - 1; while (i) { const p = (i - 1) >> 1; if (a[p][0] <= a[i][0]) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } } pop() { const a = this.a, r = a[0], f = a.pop(); if (a.length) { a[0] = f; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c][0] < a[m][0]) m = c; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } } return r; } }
export function controlerAcces(voies, barrieres) {
  const adj = new Map(), pos = new Map(), src = new Set(), def = new Map(), bar = new Map(barrieres.map(n => [cl(n), n.tags]));
  const lien = (a, b, d, v) => { let l = adj.get(a); if (!l) adj.set(a, l = []); l.push([b, d, v]); };
  for (const v of voies.values()) { const t = v.tags; if (!ROUTE.test(t.highway) && t.highway !== 'track') continue; def.set(v.id, defauts(t)); let a = null; for (const q of v.geometry) { if (!q) { a = null; continue; } const i = cl(q); pos.set(i, q); if (a) { const d = D(pos.get(a), q); lien(a, i, d, v.id); lien(i, a, d, v.id); } a = i; if (PRINCIPALE.test(t.highway)) src.add(i); } }
  const ferme = t => t.barrier === 'block' || t.barrier === 'bollard' || t.barrier === 'jersey_barrier' || !libre(t.motor_vehicle ?? t.vehicle ?? t.access);
  const cout = new Map(), prec = new Map(), vus = new Set(), tas = new Tas(); for (const s of src) { cout.set(s, 0); tas.push([0, s]); }
  while (tas.a.length) { const [c, i] = tas.pop(); if (vus.has(i)) continue; vus.add(i); for (const [j, d, v] of adj.get(i) ?? []) { const f = def.get(v), b = bar.get(j), n = c + d * (f.includes('interdit') ? 60 : f.includes('piste') ? 25 : 1) + (b ? ferme(b) ? 60000 : 100 : 0); if (n < (cout.get(j) ?? Infinity)) { cout.set(j, n); prec.set(j, [i, v]); tas.push([n, j]); } } }
  const G = new Map(); for (const [i, p] of pos) if (cout.has(i)) { const k = `${Math.floor(p.lat / .003)}_${Math.floor(p.lon / .003)}`; let l = G.get(k); if (!l) G.set(k, l = []); l.push(i); }
  return p => {
    let b = null, m = 150; const x = Math.floor(p.lat / .003), y = Math.floor(p.lon / .003); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) for (const i of G.get(`${x + u}_${y + v}`) ?? []) { const d = D(pos.get(i), p) + (adj.get(i).every(e => def.get(e[2]).includes('piste')) ? 60 : 0); if (d < m) { m = d; b = i; } }
    if (!b) return null; const km = {}, noms = []; let n = b, long = 0, barriere = null; for (;;) { const e = bar.get(n); if (e) { if (ferme(e)) km.interdit = (km.interdit ?? 0) + 1000; else if (/gate/.test(e.barrier)) barriere = e.barrier; else if (e.barrier === 'toll_booth') km['péage'] = (km['péage'] ?? 0) + 1; } const q = prec.get(n); if (!q) break; const [o, v] = q, d = D(pos.get(o), pos.get(n)), t = voies.get(v).tags; long += d; for (const f of new Set(def.get(v))) km[f] = (km[f] ?? 0) + d; const r = t.ref ?? t.name; if (r && !noms.includes(r)) noms.push(r); n = o; }
    if (!noms.length) for (const [, , v] of adj.get(b)) { const r = voies.get(v).tags.ref; if (r) { noms.push(r); break; } }
    return { ok: !(km.piste > 300) && !(km.interdit > 50), defauts: Object.fromEntries(Object.entries(km).map(([k, v]) => [k, Math.round(v)])), barriere, route: noms[0] ?? null, longueur: Math.round(long) };
  };
}
/* ---- Décision pour un parking : null (refusé) ou sa fiche d'accès ---- */
const OFFICIELLE = /^(D|N|A|HU|CG|C|L|LV|GI|GIV|RD) ?-?\d/;
const HEBERGEMENT = /h[oôó]tel|hostal|refug|albergue|auberge|parador|camping|cabane|bus\b|priv/i;
export function jugerParking(p, tags, controle, regles, hebergements = []) {
  if (/^(private|no|customers|permit|delivery|residents|employees)$/.test(tags.access ?? '') || /^(no|private)$/.test(tags.motor_vehicle ?? tags.motorcar ?? '')) return { refus: 'parking privé ou réservé' };
  if (HEBERGEMENT.test(`${tags.name ?? ''} ${tags.description ?? ''}`) || /PMR|blue badge/i.test(tags.note ?? '') || /disabled/.test(tags.parking_space ?? '') || (tags.capacity && +tags.capacity <= 2)) return { refus: 'parking d’hébergement, de bus ou réservé' };
  const a = controle(p); if (!a) return { refus: 'aucune route à proximité' };
  const r = regles.filter(x => p.lat >= x.zone[0] && p.lon >= x.zone[1] && p.lat <= x.zone[2] && p.lon <= x.zone[3] && (!x.route || x.route === a.route));
  if (!r.some(x => x.sources.length) && hebergements.some(h => D(h, p) < 80)) return { refus: 'parking à côté d’un hôtel, d’un refuge gardé ou d’un camping' };
  if (r.some(x => x.statut === 'exclu')) return { refus: 'route non praticable en voiture ordinaire' };
  if (!a.ok && !r.some(x => x.force)) return { refus: a.defauts.piste > 300 ? 'accès par une piste' : 'route interdite aux voitures' };
  const notes = r.flatMap(x => x.notes), dit = re => notes.some(n => re.test(n)); let statut = r.some(x => x.statut === 'reglemente') ? 'reglemente' : r.some(x => x.statut === 'verifier') ? 'verifier' : 'libre';
  const doute = t => { if (statut === 'libre') statut = 'verifier'; notes.push(t); };
  if (a.defauts['revêtement'] > 300 && !r.some(x => x.sources.length)) doute(`Revêtement de la route inconnu sur ${(a.defauts['revêtement'] / 1000).toFixed(1).replace('.', ',')} km.`);
  if (a.barriere && !r.length) doute('Barrière signalée sur la route : ouverture non connue.');
  if (a.defauts.horaires && !r.length) doute('Restriction de circulation selon les horaires ou la saison, non précisée.');
  if (a.defauts['péage'] && !dit(/péage|payant/i)) notes.push('Péage signalé sur la route par OpenStreetMap.');
  if (tags.fee && !/^no$/.test(tags.fee) && !dit(/payant/i)) notes.push(`Parking payant${tags.charge ? ` (${tags.charge.replace(/ ?EUR/, ' €')} selon OpenStreetMap)` : ''}.`);
  return { parking: tags.name ?? null, route: OFFICIELLE.test(a.route ?? '') ? a.route : null, lat: +p.lat.toFixed(5), lon: +p.lon.toFixed(5), altitude: null, statut, hiver: r.some(x => x.hiver), notes, sources: [...new Set(r.flatMap(x => x.sources))] };
}
