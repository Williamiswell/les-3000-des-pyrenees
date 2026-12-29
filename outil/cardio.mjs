// Cardio privé : calculé depuis le fichier d'origine et gardé dans originaux/cardio, hors de Git et hors du site.
import fs from 'node:fs'; import path from 'node:path'; import { ORIGINAUX, ecrire, idValide, jeter } from './stockage.mjs'; import { lireTrace } from './fichiers.mjs'; import { calculer } from '../site/js/gpx.js'; import { calculerCardio, limitesZones } from '../site/js/cardio-calcul.js';
const DOS = path.join(ORIGINAUX, 'cardio'), REGL = path.join(DOS, 'reglages.json'), VERSION = 1; fs.mkdirSync(DOS, { recursive: true });
const fichier = id => path.join(DOS, `sortie-${id}.json`);
export const fcMax = () => fs.existsSync(REGL) ? JSON.parse(fs.readFileSync(REGL, 'utf8')).fcMax ?? null : null;
export const reglerFcMax = v => ecrire(REGL, JSON.stringify({ fcMax: v }));
export const oublier = id => jeter(fichier(id));
// dernier fichier d'origine déposé pour cette sortie
const origine = id => { const d = path.join(ORIGINAUX, 'traces'); return fs.readdirSync(d).map(n => [n, n.startsWith(id + '-') ? +(n.slice(id.length + 1).match(/^(\d{13})\.\w+$/)?.[1] ?? 0) : 0]).filter(x => x[1]).sort((a, b) => b[1] - a[1]).map(x => path.join(d, x[0]))[0]; };
export async function lire(id) {
  if (!idValide(id)) return null; const f = fichier(id); let c = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null;
  if (c?.version !== VERSION) { const o = origine(id); if (!o) return null; const t = await lireTrace(fs.readFileSync(o)), r = calculerCardio(t, calculer(t)); c = { version: VERSION, zonesMontre: t.zonesMontre ?? null, cardio: r }; ecrire(f, JSON.stringify(c)); }
  return c.cardio ? { ...c.cardio, zones: limitesZones(c.zonesMontre, fcMax()) } : null;
}
