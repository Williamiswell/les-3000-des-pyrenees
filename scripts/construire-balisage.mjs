// Prépare outil/balisage-osm.json puis le balisage de chaque parcours. node scripts/construire-balisage.mjs [<cache chemins> <relations.json>]
import fs from 'node:fs'; import { classer, baliser } from '../outil/balisage.mjs'; import { calculer } from '../site/js/gpx.js'; import { lireJson, ecrireJson, lireTracePubliee } from '../outil/stockage.mjs';
const [,, cache, rel] = process.argv, F = new URL('../outil/balisage-osm.json', import.meta.url);
if (cache) {
  const itineraires = [], parVoie = new Map(); for (const e of JSON.parse(fs.readFileSync(rel)).elements) { const c = classer(e.tags ?? {}); if (!c) continue; const i = itineraires.push(c) - 1; for (const m of e.members ?? []) if (m.type === 'way') (parVoie.get(m.ref) ?? parVoie.set(m.ref, []).get(m.ref)).push(i); }
  const voies = [], vus = new Set(); for (const f of fs.readdirSync(cache)) for (const e of JSON.parse(fs.readFileSync(`${cache}/${f}`)).elements) { if (e.type !== 'way' || !e.geometry || vus.has(e.id) || !parVoie.has(e.id)) continue; vus.add(e.id); const l = []; let y = 0, x = 0; for (const p of e.geometry) if (p) { const Y = Math.round(p.lat * 1e5), X = Math.round(p.lon * 1e5); l.push(Y - y, X - x); y = Y; x = X; } voies.push([parVoie.get(e.id), l]); }
  fs.writeFileSync(F, JSON.stringify({ source: '© contributeurs OpenStreetMap, ODbL', date: new Date().toISOString().slice(0, 10), itineraires, voies })); console.log(itineraires.length, 'itinéraires balisés,', voies.length, 'voies,', (fs.statSync(F).size / 1048576).toFixed(1), 'Mo');
}
const d = lireJson('parcours.json', { parcours: [] }); let sans = 0; for (const p of d.parcours) { const t = lireTracePubliee(p.id), c = calculer(t).cumul; p.balisage = baliser(t.points, c, p.type, /c2c/.test(p.id) ? 25 : 15); if (p.balisage.every(b => !b.balises.length)) sans++; } ecrireJson('parcours.json', d);
console.log(d.parcours.length, 'parcours,', sans, 'sans aucun balisage connu');
