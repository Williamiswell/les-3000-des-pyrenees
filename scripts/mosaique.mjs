import sharp from 'sharp';
const [,, sortie, z, lat, lon] = process.argv; const n = 2 ** z, X = Math.floor((+lon + 180) / 360 * n), s = Math.sin(lat * Math.PI / 180), Y = Math.floor((.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
const U = {
  fr: (x, y) => `https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&TILEMATRIXSET=PM&FORMAT=image/png&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}`,
  es: (x, y) => `https://www.ign.es/wmts/mapa-raster?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=MTN&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&FORMAT=image/jpeg&TILEMATRIX=${z}&TILECOL=${x}&TILEROW=${y}`,
  otm: (x, y) => `https://a.tile.opentopomap.org/${z}/${x}/${y}.png`,
};
let i = 0; const parts = [];
for (const k in U) { for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) { const r = await fetch(U[k](X - 1 + a, Y - 1 + b), { headers: { 'User-Agent': 'Mozilla/5.0' } }); if (r.ok) parts.push({ input: await sharp(Buffer.from(await r.arrayBuffer())).resize(256).png().toBuffer(), left: i * 780 + a * 256, top: b * 256 }); else console.log(k, r.status); } i++; }
await sharp({ create: { width: 2330, height: 768, channels: 3, background: '#f0f' } }).composite(parts).png().toFile(sortie);
