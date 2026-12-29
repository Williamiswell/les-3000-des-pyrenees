// Chargement des fichiers de données et état commun.
export const etat = { sommets: [], parId: new Map(), parcours: [], recherches: {}, sorties: [], validations: {}, photosSommets: {}, reglages: { vitesse: 4, montee: 300, alerteHeures: 12 } };
const lire = async (f, defaut) => { const r = await fetch(`data/${f}`, { cache: 'no-cache' }); if (!r.ok) { if (defaut !== undefined && r.status === 404) return defaut; throw new Error(f); } return r.json(); };
export async function charger() {
  const [s, p, o, v, ph, r] = await Promise.all([lire('sommets.json'), lire('parcours.json', { parcours: [], recherches: {} }), lire('sorties.json', []), lire('validations.json', {}), lire('photos-sommets.json', {}), lire('reglages.json', etat.reglages)]);
  Object.assign(etat, { sommets: s, parcours: p.parcours, recherches: p.recherches ?? {}, sorties: o.sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')), validations: v, photosSommets: ph, reglages: r });
  etat.parId = new Map(s.map(x => [x.id, x]));
  etat.valides = new Set([...Object.keys(v), ...o.flatMap(x => x.sommets)].filter(i => etat.parId.has(i)));
}
const traces = new Map();
export const chargerTrace = id => { if (!traces.has(id)) traces.set(id, lire(`traces/${id}.json`).catch(e => { traces.delete(id); throw e; })); return traces.get(id); };
export const chargerCardio = id => lire(`cardio/${id}.json`, null);
export const oublierTraces = () => traces.clear();
export const sortiesDe = id => etat.sorties.filter(s => s.sommets.includes(id));
export const parcoursDe = id => etat.parcours.filter(p => p.sommet === id);
export const photosDe = id => {
  const s = etat.parId.get(id);
  const proche = p => p.lat != null && Math.hypot((p.lat - s.latitude) * 111200, (p.lon - s.longitude) * 81700) < 1500;
  const miennes = [...(etat.validations[id]?.photos ?? []), ...sortiesDe(id).flatMap(o => o.photos.filter(p => o.sommets.length === 1 || proche(p)))].map(p => ({ ...p, grande: `data/photos/${p.id}.webp`, petite: `data/photos/${p.id}-m.webp` }));
  const libre = etat.photosSommets[id];
  return [...miennes, ...(libre ? [{ ...libre, libre: true, grande: `data/photos-libres/${id}.webp`, petite: `data/photos-libres/${id}-m.webp` }] : [])];
};
const CLE = 'les3000-favoris';
export const favoris = { liste() { try { return JSON.parse(localStorage.getItem(CLE)) ?? []; } catch { return []; } }, a(id) { return this.liste().includes(id); }, basculer(id) { const l = this.liste(), n = l.includes(id) ? l.filter(x => x !== id) : [...l, id]; try { localStorage.setItem(CLE, JSON.stringify(n)); } catch { /* stockage refusé */ } return n.includes(id); } };
