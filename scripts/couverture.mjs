// Compte les sommets sans détail cartographique, par fond et par niveau de zoom.
import sharp from 'sharp'; import fs from 'node:fs';
const S = JSON.parse(fs.readFileSync(new URL('../data/sommets.json', import.meta.url))), w = (b, l, s, j, f) => (z, x, y) => `${b}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${l}&STYLE=${s}&TILEMATRIXSET=${j}&FORMAT=${f}&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}`;
const F = { plan: w('https://data.geopf.fr/wmts', 'GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2', 'normal', 'PM', 'image/png'), mtn: w('https://www.ign.es/wmts/mapa-raster', 'MTN', 'default', 'GoogleMapsCompatible', 'image/jpeg') };
for (const z of [11, 12, 13, 14, 15]) for (const f in F) {
  const t = new Map(); for (const s of S) { const n = 2 ** z, q = Math.sin(s.latitude * Math.PI / 180), k = [Math.floor((s.longitude + 180) / 360 * n), Math.floor((.5 - Math.log((1 + q) / (1 - q)) / (4 * Math.PI)) * n)].join(); (t.get(k) ?? t.set(k, []).get(k)).push(s); }
  const l = [...t], vides = []; await Promise.all(Array.from({ length: 10 }, async () => { for (let e; (e = l.shift());) { const [x, y] = e[0].split(','); try { const r = await fetch(F[f](z, x, y), { signal: AbortSignal.timeout(15000) }); const st = await sharp(Buffer.from(await r.arrayBuffer())).greyscale().stats(); if (st.channels[0].stdev < 9) vides.push(...e[1]); } catch { vides.push(...e[1]); } } }));
  console.log(z, f, 'vides :', vides.length, vides.slice(0, 5).map(s => s.nom).join(', '));
}
