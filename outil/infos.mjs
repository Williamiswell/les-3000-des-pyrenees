// Origine, date de création et dernier passage de chaque parcours. Rien n'est déduit : ce qui manque reste vide.
import { distanceTrace, calculer } from '../site/js/gpx.js'; import { lireTracePubliee } from './stockage.mjs';
const C2C = 'https://api.camptocamp.org', TOLERANCE = 60, PART = .9;
export const aujourdhui = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const LICENCES = { osm: 'https://opendatacommons.org/licenses/odbl/', camptocamp: 'https://creativecommons.org/licenses/by-sa/3.0/deed.fr' };
export const typeOrigine = p => p.source?.type ?? (/camptocamp\.org\/routes\/\d+/.test(p.source?.url ?? '') ? 'camptocamp' : /openstreetmap\.org\/copyright/.test(p.source?.url ?? '') ? 'osm' : 'fichier');
/** Fichier déposé : est-ce un export Garmin, et quelle date de création donne-t-il ? */
export function lireOrigine(buf) {
  if (buf.length > 12 && buf.toString('latin1', 8, 12) === '.FIT') return { garmin: true, date: null };
  const x = buf.toString('utf8'), tete = x.slice(0, x.search(/<(?:\w+:)?(?:trk|rte|wpt)[\s>]/) + 1 || 4000), t = tete.match(/<(?:\w+:)?metadata>[\s\S]*?<(?:\w+:)?time>\s*(\d{4}-\d\d-\d\d)/)?.[1] ?? null;
  return { garmin: /creator\s*=\s*["'][^"']*garmin/i.test(tete), date: t };
}
/** Une sortie compte comme passage si elle valide le sommet et suit au moins 90 % du tracé à moins de 60 m. */
export function suit(parcours, sortie, cumul = calculer(sortie).cumul) { const l = parcours.points; return l.filter(p => distanceTrace(sortie, cumul, p).distance <= TOLERANCE).length >= l.length * PART; }
export function majSorties(liste, sorties, lire = lireTracePubliee) {
  const traces = new Map(), t = id => { if (!traces.has(id)) { const x = lire(id); traces.set(id, { x, cumul: calculer(x).cumul }); } return traces.get(id); };
  for (const p of liste) {
    let r = null; for (const s of sorties.filter(s => s.date && s.sommets.includes(p.sommet)).sort((a, b) => b.date.localeCompare(a.date))) { const o = t(s.id); if (suit(t(p.id).x, o.x, o.cumul)) { r = { id: s.id, date: s.date }; break; } }
    const i = p.infos ??= { trace: null, sortie: null, camptocamp: null, maj: null }, avant = JSON.stringify(i.sortie ?? null); i.sortie = r;
    if (JSON.stringify(r) !== avant && typeOrigine(p) !== 'camptocamp') i.maj = aujourdhui();
  }
}
const ACT = { hiking: 'randonnée', skitouring: 'ski de rando', snowshoeing: 'raquettes', mountain_climbing: 'alpinisme', snow_ice_mixed: 'neige et glace', rock_climbing: 'escalade', mountain_biking: 'VTT', ice_climbing: 'cascade de glace', paragliding: 'parapente' };
/** Camptocamp : version où le tracé actuel a été mis en ligne, puis dernière sortie publiée liée à l'itinéraire. */
export async function lireCamptocamp(id, chercher = fetch) {
  const g = async u => { const r = await chercher(`${C2C}/${u}`, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`Camptocamp a répondu ${r.status}`); return r.json(); };
  const d = await g(`routes/${id}`), l = (d.locales.find(x => x.lang === 'fr') ?? d.locales[0]).lang, actuel = d.geometry?.geom_detail ?? null, v = (await g(`document/${id}/history/${l}`)).versions.sort((a, b) => b.written_at.localeCompare(a.written_at)); let trace = null;
  if (actuel) for (const x of v) { const doc = (await g(`routes/${id}/${l}/${x.version_id}`)).document; if (doc?.geometry?.geom_detail !== actuel) break; trace = x.written_at.slice(0, 10); }
  let o = null, n = 0, total = 0; do { const r = await g(`outings?r=${id}&limit=100&offset=${n}`); total = r.total; for (const s of r.documents) if (s.date_end && (!o || s.date_end > o.date_end)) o = s; if (!r.documents.length) break; n += r.documents.length; } while (n < total);
  return { trace, passage: o ? { id: o.document_id, date: o.date_end, activite: o.activities.map(a => ACT[a] ?? null).filter(Boolean).join(', ') || null } : null };
}
/** Met à jour toutes les fiches. En cas de panne de Camptocamp, l'ancienne information et sa date restent. */
export async function actualiser(liste, sorties, { chercher, lire } = {}) {
  majSorties(liste, sorties, lire); const vus = new Map(), pannes = [];
  await Promise.all(liste.map(async p => {
    const type = typeOrigine(p); p.source.type = type; if (LICENCES[type]) p.source.licenceUrl = LICENCES[type]; if (type !== 'camptocamp') { p.infos.maj = aujourdhui(); return; }
    const id = p.source.url.match(/routes\/(\d+)/)[1]; if (!vus.has(id)) vus.set(id, lireCamptocamp(id, chercher)); try { const c = await vus.get(id); Object.assign(p.infos, { trace: { type: 'source', date: c.trace }, camptocamp: c.passage, maj: aujourdhui() }); } catch (e) { if (!pannes.includes(e.message)) pannes.push(e.message); }
  })); return pannes;
}
