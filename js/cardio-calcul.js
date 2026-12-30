// Calculs de fréquence cardiaque. Rien n'est estimé : sans mesure, la valeur reste vide.
export const POURCENTS = [60, 70, 80, 90], TRANCHE = 250;
export const fcValide = v => Number.isFinite(+v) && +v >= 25 && +v <= 250 ? Math.round(+v) : null;

// Limites entre zones, en battements : celles de la montre d'abord, sinon % de la FC max réglée par l'utilisateur.
export function limitesZones(zonesMontre, fcMax) {
  if (zonesMontre?.length === 4) return { source: 'montre', limites: zonesMontre };
  if (fcMax) return { source: 'fcmax', limites: POURCENTS.map(p => fcMax * p / 100) };
  return null;
}
export const zoneDe = (fc, z) => fc == null || !z ? null : z.limites.filter(l => fc >= l).length; // 0 à 4

// Points : [lon, lat, altitude, distance (m), D+ cumulé (m), FC ou null, 1 si montée]
export function calculerCardio(trace, calc) {
  const p = trace.points, { cumul, montee } = calc; if (!p.some(q => q.fc != null)) return null;
  // chaque mesure compte pour la durée qu'elle couvre ; au-delà de 30 s, c'est une pause ou un trou
  const poids = i => { const a = p[i].t, b = p[i + 1]?.t; if (a == null || b == null) return 1; const d = (b - a) / 1000; return d > 0 && d <= 30 ? d : d <= 0 ? 0 : 1; };
  const moy = l => { let s = 0, n = 0, m = 0; for (const i of l) { if (p[i].fc == null) continue; const w = poids(i); s += p[i].fc * w; n += w; m = Math.max(m, p[i].fc); } return n ? { moyenne: Math.round(s / n), max: m } : { moyenne: null, max: null }; };
  const tout = p.map((_, i) => i), total = montee ? montee.cumul.at(-1) : 0, tranches = [];
  if (total > 0) { const g = Array.from({ length: Math.ceil(total / TRANCHE) }, () => []); for (const i of tout) if (montee.active[i]) g[Math.min(g.length - 1, Math.floor(montee.cumul[i] / TRANCHE))].push(i); g.forEach((l, k) => tranches.push({ de: k * TRANCHE, a: Math.min(total, (k + 1) * TRANCHE), ...moy(l) })); }
  const debuts = new Set(); { let k = 0; for (const s of trace.segments) { debuts.add(k); k += s.length; } }
  const coupe = i => debuts.has(i) || (p[i].t != null && p[i - 1].t != null && p[i].t - p[i - 1].t > 30000);
  const pas = Math.max(1, Math.round(p.length / 5000)), points = [], coupures = [];
  for (let i = 0; i < p.length;) {
    if (i && coupe(i)) coupures.push(points.length);
    let j = i + 1; while (j < p.length && j - i < pas && (p[j].fc == null) === (p[i].fc == null) && !coupe(j)) j++;
    const l = tout.slice(i, j), m = i ? i + ((j - i) >> 1) : 0, q = p[j === p.length ? j - 1 : m], k = j === p.length ? j - 1 : m;
    points.push([+q.lon.toFixed(6), +q.lat.toFixed(6), calc.alt[k] == null ? null : +calc.alt[k].toFixed(1), Math.round(cumul[k]), montee ? Math.round(montee.cumul[k]) : null, moy(l).moyenne, montee?.active[k] ? 1 : 0]); i = j;
  }
  return { ...moy(tout), dplus: calc.stats.dplus, distance: calc.stats.distance, tranches, points, coupures };
}
