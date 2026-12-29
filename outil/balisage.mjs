// Balisage réel d'un parcours, d'après les itinéraires balisés d'OpenStreetMap (balisage-osm.json, ODbL).
import fs from 'node:fs';
const F = new URL('./balisage-osm.json', import.meta.url), COUL = { red: 'rouge', white: 'blanc', yellow: 'jaune', green: 'vert', blue: 'bleu', black: 'noir', orange: 'orange', brown: 'marron', purple: 'violet', gray: 'gris', grey: 'gris' };
const liste = l => l.length > 1 ? `${l.slice(0, -1).join(', ')} et ${l.at(-1)}` : l[0];
// Un itinéraire → { type, nom, couleurs } ou null si son balisage n'est pas connu.
export function classer(t) {
  if (/proposed|abandoned|disused/.test(t.state ?? '')) return null; const ref = (t.ref ?? '').trim(), nom = (t.name ?? '').trim(), o = (t['osmc:symbol'] ?? '').split(':').map(x => x.trim()); let c = [];
  if (o.length > 1) for (const m of [o[1], ...o.slice(2, 4)]) { const k = m?.split('_')[0]; if (COUL[k] && !c.includes(COUL[k]) && (m === o[1] || m.includes('_'))) c.push(COUL[k]); }
  const tout = `${ref} ${nom}`, pays = /\bGRP\b|GR ?®? ?de Pays/i.test(tout), gr = !pays && (/^GR ?®?[- .]?\d/i.test(ref) || /^(variante )?GR ?®?[- .]?\d/i.test(nom)), pres = /^PR[- .]?[A-Z]{1,2}[- .]?\d/i.test(ref), sl = /^SL[- .]?[A-Z]{1,2}/i.test(ref), pr = /^PR\b/i.test(ref);
  if (gr) c = ['blanc', 'rouge']; else if (pays) c = ['jaune', 'rouge']; else if (!c.length) c = pres ? ['blanc', 'jaune'] : sl ? ['blanc', 'vert'] : pr ? ['jaune'] : []; if (!c.length || !(ref || nom)) return null;
  const jr = c.length === 2 && c.includes('jaune') && c.includes('rouge'), type = gr ? 'GR' : pays || jr ? 'GR de Pays' : pres ? 'PR espagnol' : sl ? 'Sentier local espagnol' : pr || (c.length === 1 && c[0] === 'jaune') ? 'PR' : 'Sentier balisé';
  return { type, nom: (gr ? (ref.match(/^GR/i) ? ref : nom.match(/GR ?®?[- .]?[\d.]+( ?[A-Z]\b)?/i)?.[0] ?? nom) : nom || ref).slice(0, 80), couleurs: c, texte: liste(c) };
}
let idx; const PAS = .002, ky = 111195;
function index() {
  if (idx) return idx; const j = JSON.parse(fs.readFileSync(F)), g = new Map();
  j.voies.forEach(([ids, l]) => { let a = null, x = 0, y = 0; for (let i = 0; i < l.length; i += 2) { y += l[i]; x += l[i + 1]; const b = { lat: y / 1e5, lon: x / 1e5 }; if (a) { const s = { a, b, ids }; for (let u = Math.floor(Math.min(a.lat, b.lat) / PAS); u <= Math.floor(Math.max(a.lat, b.lat) / PAS); u++) for (let v = Math.floor(Math.min(a.lon, b.lon) / PAS); v <= Math.floor(Math.max(a.lon, b.lon) / PAS); v++) { const k = `${u}_${v}`; (g.get(k) ?? g.set(k, []).get(k)).push(s); } } a = b; } });
  return idx = { itineraires: j.itineraires, g };
}
function autour(p, max) {
  const { g } = index(), r = new Set(), kx = ky * Math.cos(p.lat * Math.PI / 180), u = Math.floor(p.lat / PAS), v = Math.floor(p.lon / PAS);
  for (let i = u - 1; i <= u + 1; i++) for (let j = v - 1; j <= v + 1; j++) for (const s of g.get(`${i}_${j}`) ?? []) { const ax = (s.a.lon - p.lon) * kx, ay = (s.a.lat - p.lat) * ky, dx = (s.b.lon - s.a.lon) * kx, dy = (s.b.lat - s.a.lat) * ky, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; if (Math.hypot(ax + t * dx, ay + t * dy) <= max) for (const k of s.ids) r.add(k); }
  return r;
}
// Portions dans l'ordre : [{ de, a (km), balises: [indices de itineraires] }]. Aller-retour : l'aller seulement.
export function baliser(points, cumul, type, max = 15) {
  const total = cumul.at(-1) * (type === 'aller-retour' ? .5 : 1), pas = 20, n = Math.max(1, Math.round(total / pas)), ech = []; let k = 0;
  for (let i = 0; i <= n; i++) { const d = total * i / n; while (k < cumul.length - 2 && cumul[k + 1] < d) k++; const f = (d - cumul[k]) / ((cumul[k + 1] - cumul[k]) || 1), a = points[k], b = points[k + 1] ?? a; ech.push(autour({ lat: a.lat + (b.lat - a.lat) * f, lon: a.lon + (b.lon - a.lon) * f }, max)); }
  const cles = new Map(), it = index().itineraires, cle = i => `${it[i].type}|${it[i].nom}|${it[i].texte}`; for (const e of ech) for (const i of e) if (!cles.has(cle(i))) cles.set(cle(i), i);
  const actifs = ech.map(() => []); for (const [c, rep] of cles) { const oui = ech.map(e => [...e].some(i => cle(i) === c)); // bouche les trous courts, retire les croisements
    const passe = (val, long) => { for (let i = 0; i < oui.length;) { let j = i; while (j < oui.length && oui[j] === oui[i]) j++; if (oui[i] === val && j - i < long / pas && (val || (i > 0 && j < oui.length))) for (let q = i; q < j; q++) oui[q] = !val; i = j; } }; passe(false, 100); passe(true, 200); oui.forEach((o, i) => { if (o) actifs[i].push(rep); }); }
  const r = []; actifs.forEach((l, i) => { const c = l.slice().sort((a, b) => a - b).join(), de = Math.max(0, total * (i - .5) / n) / 1000, a = Math.min(total, total * (i + .5) / n) / 1000, x = r.at(-1); if (x && x.c === c) x.a = a; else r.push({ c, de, a, l }); });
  const net = []; for (const x of r) { const y = net.at(-1); if (y && (y.c === x.c || x.a - x.de < .1)) y.a = x.a; else net.push(x); }
  return net.map(x => ({ de: +x.de.toFixed(1), a: +x.a.toFixed(1), balises: x.l.map(i => ({ type: it[i].type, nom: it[i].nom, couleurs: it[i].couleurs })) }));
}
