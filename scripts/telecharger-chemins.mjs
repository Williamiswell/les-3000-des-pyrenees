// Télécharge par petites zones les chemins et parkings OpenStreetMap (ODbL) autour des sommets. node scripts/telecharger-chemins.mjs <dossier cache>
import fs from 'node:fs';
const dos = process.argv[2], S = JSON.parse(fs.readFileSync(new URL('../data/sommets.json', import.meta.url))), P = .1, cases = new Set();
for (const s of S) for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) cases.add(`${Math.floor(s.latitude / P) + a}_${Math.floor(s.longitude / P) + b}`);
const file = [...cases].filter(c => !fs.existsSync(`${dos}/${c}.json`)), t0 = Date.now(); console.log(cases.size, 'zones,', file.length, 'à télécharger');
const srv = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
await Promise.all(srv.map(async u => { let ratés = 0; while (file.length && Date.now() - t0 < 900000 && ratés < 12) { const l = file.splice(0, 3), q = l.map(c => { const [a, b] = c.split('_').map(Number), z = `(${(a * P).toFixed(3)},${(b * P).toFixed(3)},${((a + 1) * P).toFixed(3)},${((b + 1) * P).toFixed(3)})`; return `way[highway][highway!~"motorway|construction|proposed|corridor|raceway"]${z};nwr[amenity=parking]${z};nwr[tourism~"alpine_hut|wilderness_hut"]${z};`; });
  try { const r = await fetch(u, { method: 'POST', headers: { 'User-Agent': 'les-3000-pyrenees/1.0' }, body: new URLSearchParams({ data: `[out:json][timeout:90];(${q.join('')});out body geom qt;` }), signal: AbortSignal.timeout(100000) }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (j.remark) throw new Error(j.remark);
    fs.writeFileSync(`${dos}/${l[0]}.json`, JSON.stringify(j)); for (const c of l.slice(1)) fs.writeFileSync(`${dos}/${c}.json`, '{"elements":[]}'); console.log('reste', file.length, j.elements.length, new URL(u).host); await new Promise(f => setTimeout(f, 6000)); }
  catch (e) { ratés++; file.push(...l); console.log(new URL(u).host, e.message); await new Promise(f => setTimeout(f, 25000)); } } }));
console.log('Fin, reste', file.length);
