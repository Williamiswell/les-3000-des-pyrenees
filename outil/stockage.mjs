// Lecture et écriture des données du projet. Écritures atomiques, avec copie de l'ancienne version.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import crypto from 'node:crypto';
import { lireGPX, calculer, controler, sommetsAtteints, traceLegere, ecrireGPX, estimerDuree } from '../site/js/gpx.js';
export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DATA = process.env.LES3000_DATA ? path.resolve(process.env.LES3000_DATA) : path.join(RACINE, 'data');
export const ORIGINAUX = process.env.LES3000_ORIGINAUX ? path.resolve(process.env.LES3000_ORIGINAUX) : path.join(RACINE, 'originaux');
for (const d of [DATA, 'gpx', 'traces', 'photos', 'photos-libres']) fs.mkdirSync(path.join(DATA, d === DATA ? '' : d), { recursive: true });
for (const d of ['traces', 'photos', 'corbeille', 'sauvegardes']) fs.mkdirSync(path.join(ORIGINAUX, d), { recursive: true });
export const lireJson = (f, d) => { const p = path.join(DATA, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : d; };
export function ecrire(p, contenu) { const t = `${p}.${crypto.randomBytes(4).toString('hex')}.tmp`; fs.writeFileSync(t, contenu); fs.renameSync(t, p); }
export function ecrireJson(f, v, { sauvegarde = true } = {}) {
  const p = path.join(DATA, f), dos = path.join(ORIGINAUX, 'sauvegardes');
  if (sauvegarde && fs.existsSync(p)) { fs.copyFileSync(p, path.join(dos, `${f.replace('.json', '')}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)); const l = fs.readdirSync(dos).filter(x => x.startsWith(f.replace('.json', '') + '-2')).sort(); for (const x of l.slice(0, -30)) fs.rmSync(path.join(dos, x)); }
  ecrire(p, JSON.stringify(v, null, 1));
}
export const sommets = () => lireJson('sommets.json', []);
export const reglages = () => lireJson('reglages.json', { vitesse: 4, montee: 300, maxKm: 40, maxHeures: 13, alerteHeures: 12 });
export const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'sans-nom';
export const idValide = i => typeof i === 'string' && /^[a-z0-9][a-z0-9-]{0,90}$/.test(i);
export const nouvelId = () => crypto.randomBytes(5).toString('hex');

export function analyser(trace, { genre, activite, sommet = null, ancien = null }) {
  const calc = calculer(trace), s = sommet ? sommets().find(x => x.id === sommet) : null, r = { ...controler(trace, calc, { genre, activite, sommet: s, ancien: ancien?.stats }), stats: { ...calc.stats } };
  if (genre === 'parcours') {
    const g = reglages(); if (r.stats.dureeMouvement) { r.stats.duree = r.stats.dureeMouvement; r.stats.dureeEstimee = false; } else { r.stats.duree = estimerDuree(r.stats, g); r.stats.dureeEstimee = true; }
    if (r.stats.distance > g.maxKm * 1000) r.alertes.push(`Le parcours dépasse ${g.maxKm} km.`); if (r.stats.duree > g.maxHeures * 3600) r.alertes.push(`Le parcours dépasse ${g.maxHeures} h de marche.`);
  } else {
    r.atteints = sommetsAtteints(trace, calc.cumul, sommets()).map(a => ({ ...a, distance: Math.round(a.distance) }));
    if (ancien) r.perdus = (ancien.sommets ?? []).filter(i => !r.atteints.some(a => a.id === i));
  }
  r.trace = traceLegere(trace, calc.cumul); return { r, calc };
}
export function ecrireTrace(id, trace, nom, source) { const c = calculer(trace); ecrire(path.join(DATA, 'gpx', `${id}.gpx`), ecrireGPX(trace, { nom, source })); ecrire(path.join(DATA, 'traces', `${id}.json`), JSON.stringify(traceLegere(trace, c.cumul))); return c.stats; }
export const lireTracePubliee = id => lireGPX(fs.readFileSync(path.join(DATA, 'gpx', `${id}.gpx`), 'utf8'));
// Suppression réversible : les fichiers vont dans originaux/corbeille.
export function jeter(...chemins) { const d = path.join(ORIGINAUX, 'corbeille', new Date().toISOString().replace(/[:.]/g, '-')); for (const c of chemins) if (fs.existsSync(c)) { fs.mkdirSync(d, { recursive: true }); fs.renameSync(c, path.join(d, path.basename(c))); } }
export const fichiersTrace = id => [path.join(DATA, 'gpx', `${id}.gpx`), path.join(DATA, 'traces', `${id}.json`)];
export const fichiersPhoto = id => [path.join(DATA, 'photos', `${id}.webp`), path.join(DATA, 'photos', `${id}-m.webp`)];
