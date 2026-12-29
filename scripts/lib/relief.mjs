// Altitude du terrain (tuiles Mapterhorn, encodage terrarium), avec interpolation bilinéaire.
import sharp from 'sharp';
const cache = new Map();
async function tuile(z, x, y) {
  const k = `${z}/${x}/${y}`;
  if (!cache.has(k)) cache.set(k, (async () => {
    for (let i = 0; i < 4; i++) {
      try {
        const r = await fetch(`https://tiles.mapterhorn.com/${k}.webp`, { signal: AbortSignal.timeout(30000) });
        if (r.status === 404 || r.status === 204) return null;
        if (!r.ok) throw new Error(r.status);
        const { data, info } = await sharp(Buffer.from(await r.arrayBuffer())).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        return { d: data, n: info.width, c: info.channels };
      } catch (e) { if (i === 3) throw e; await new Promise(f => setTimeout(f, 1000 * (i + 1))); }
    }
  })());
  return cache.get(k);
}
export async function altitude(lat, lon, z = 14) {
  for (; z >= 11; z--) {
    const n = 2 ** z, X = (lon + 180) / 360 * n, s = Math.sin(lat * Math.PI / 180);
    const Y = (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n;
    const t = await tuile(z, Math.floor(X), Math.floor(Y));
    if (!t) continue;
    const fx = Math.max(0, (X % 1) * t.n - .5), fy = Math.max(0, (Y % 1) * t.n - .5);
    const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(t.n - 1, x0 + 1), y1 = Math.min(t.n - 1, y0 + 1);
    const v = (x, y) => { const i = (y * t.n + x) * t.c; return t.d[i] * 256 + t.d[i + 1] + t.d[i + 2] / 256 - 32768; };
    const a = fx - x0, b = fy - y0;
    return (v(x0, y0) * (1 - a) + v(x1, y0) * a) * (1 - b) + (v(x0, y1) * (1 - a) + v(x1, y1) * a) * b;
  }
  return null;
}
