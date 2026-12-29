// Prépare la copie publique, la contrôle, puis l'envoie sur GitHub. Seul le contenu de .publication part en ligne.
import { RACINE, DATA, lireJson } from './stockage.mjs';
import * as C from './cardio.mjs'; import fs from 'node:fs'; import path from 'node:path'; import { execFile } from 'node:child_process';
const SORTIE = process.env.LES3000_PUBLICATION ? path.resolve(process.env.LES3000_PUBLICATION) : path.join(RACINE, '.publication'), CONF = process.env.LES3000_CONF ?? path.join(RACINE, 'outil', 'config.json'), MARQUE = 'publication-les-3000.json';
export const config = () => fs.existsSync(CONF) ? JSON.parse(fs.readFileSync(CONF, 'utf8')) : {};
const git = (args, opts = {}) => new Promise((ok, non) => execFile('git', args, { cwd: SORTIE, windowsHide: true, maxBuffer: 5e7, timeout: 600000, ...opts }, (e, so, se) => e ? non(new Error((se || e.message).trim().split('\n').slice(-4).join(' '))) : ok(so.trim())));
export function configurer(depot) {
  const m = String(depot ?? '').trim().match(/^(?:https:\/\/github\.com\/)?([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/); if (!m) throw new Error('Adresse attendue : https://github.com/pseudo/nom-du-depot');
  const [, u, d] = m, c = { depot: `https://github.com/${u}/${d}.git`, adresse: d.toLowerCase() === `${u.toLowerCase()}.github.io` ? `https://${u.toLowerCase()}.github.io/` : `https://${u.toLowerCase()}.github.io/${d}/` };
  fs.writeFileSync(CONF, JSON.stringify(c, null, 1)); return c;
}
const lister = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === '.git' ? [] : e.isDirectory() ? lister(path.join(d, e.name)) : [path.join(d, e.name)]);
const AUTORISES = /\.(html|css|js|mjs|json|webmanifest|webp|png|svg|woff2|txt|gpx)$|\.nojekyll$/;
export async function preparer() {
  fs.mkdirSync(SORTIE, { recursive: true });
  for (const n of fs.readdirSync(SORTIE)) if (n !== '.git') fs.rmSync(path.join(SORTIE, n), { recursive: true, force: true });
  fs.cpSync(path.join(RACINE, 'site'), SORTIE, { recursive: true });
  const sorties = lireJson('sorties.json', []), parcours = lireJson('parcours.json', { parcours: [] }), validations = lireJson('validations.json', {}), libres = lireJson('photos-sommets.json', {});
  const D = path.join(SORTIE, 'data'); for (const x of ['gpx', 'traces', 'photos', 'photos-libres']) fs.mkdirSync(path.join(D, x), { recursive: true });
  // on ne copie que les fichiers réellement utilisés
  const copier = r => fs.copyFileSync(path.join(DATA, r), path.join(D, r));
  for (const f of ['sommets.json', 'parcours.json', 'sorties.json', 'validations.json', 'photos-sommets.json']) if (fs.existsSync(path.join(DATA, f))) copier(f);
  fs.writeFileSync(path.join(D, 'reglages.json'), JSON.stringify({ ...lireJson('reglages.json', {}), lienFamille: config().adresse ?? '' }));
  for (const x of [...sorties, ...parcours.parcours]) if (x.stats) { copier(`gpx/${x.id}.gpx`); copier(`traces/${x.id}.json`); }
  // cardio : seulement les sorties où l'option « Publier le cardio » a été activée
  for (const s of sorties) if (s.cardioPublic === true) { const c = await C.lire(s.id); if (c) { fs.mkdirSync(path.join(D, 'cardio'), { recursive: true }); fs.writeFileSync(path.join(D, 'cardio', `${s.id}.json`), JSON.stringify(c)); } }
  for (const p of [...sorties.flatMap(s => s.photos), ...Object.values(validations).flatMap(v => v.photos ?? [])]) { copier(`photos/${p.id}.webp`); copier(`photos/${p.id}-m.webp`); }
  for (const id of Object.keys(libres)) { copier(`photos-libres/${id}.webp`); copier(`photos-libres/${id}-m.webp`); }
  fs.writeFileSync(path.join(SORTIE, MARQUE), '{"site":"Les 3000 des Pyrénées"}\n');
  return verifier();
}
export async function verifier() {
  const fichiers = lister(SORTIE), pb = [], fs_ = path.join(SORTIE, 'data', 'sorties.json'), permis = new Set((fs.existsSync(fs_) ? JSON.parse(fs.readFileSync(fs_, 'utf8')) : []).filter(s => s.cardioPublic === true).map(s => `data/cardio/${s.id}.json`)); let taille = 0;
  for (const f of fichiers) {
    const r = path.relative(SORTIE, f).replace(/\\/g, '/'), t = fs.statSync(f).size; taille += t;
    if (!AUTORISES.test(r)) pb.push(`${r} : type de fichier non autorisé`); if (t > 95 * 1048576) pb.push(`${r} : dépasse 95 Mio`);
    if (r.endsWith('.gpx') && /<(?:\w+:)?(hr|cad|extensions|creator|author|link|power)\b|garmin/i.test(fs.readFileSync(f, 'utf8'))) pb.push(`${r} : données personnelles ou d'appareil`);
    if (r.startsWith('data/cardio/')) { if (!permis.has(r)) pb.push(`${r} : cardio non autorisé`); }
    else if (r.startsWith('data/') && r.endsWith('.json') && /"(fc\w*|hr|heart\w*|bpm|moyenne|zones\w*|tranches)"\s*:/i.test(fs.readFileSync(f, 'utf8'))) pb.push(`${r} : fréquence cardiaque`);
    if (/^data\/photos.*\.webp$|accueil/.test(r)) { const b = fs.readFileSync(f); if (b.includes('EXIF') || b.includes('XMP ')) pb.push(`${r} : métadonnées dans la photo`); }
    if (/\.(js|json|html)$/.test(r) && !r.startsWith('vendor/')) { const c = fs.readFileSync(f, 'utf8'); if (/(gh[pousr]_[A-Za-z0-9]{20,}|github_pat_|-----BEGIN|AKIA[0-9A-Z]{16})/.test(c) || /[A-Za-z]:\\\\?Users/i.test(c)) pb.push(`${r} : secret ou chemin du PC`); }
  }
  if (taille > 950 * 1048576) pb.push('Le site dépasse 950 Mio (limite GitHub Pages : 1 Go).');
  return { fichiers: fichiers.length, taille, problemes: pb };
}
export async function publier() {
  const c = config(); if (!c.depot) throw new Error("L'adresse du dépôt GitHub n'est pas encore réglée.");
  const v = await preparer(); if (v.problemes.length) throw new Error('Publication arrêtée : ' + v.problemes.slice(0, 5).join(' ; '));
  if (fs.existsSync(path.join(SORTIE, '.git'))) fs.rmSync(path.join(SORTIE, '.git'), { recursive: true, force: true });
  await git(['init', '-q', '-b', 'gh-pages']); await git(['config', 'core.autocrlf', 'false']); await git(['remote', 'add', 'origin', c.depot]);
  // garde-fou : ne jamais écraser un dépôt qui contient autre chose que ce site
  const distant = await git(['ls-remote', 'origin', 'refs/heads/gh-pages']); let bail = 'refs/heads/gh-pages:';
  if (distant) { const sha = distant.split(/\s/)[0]; await git(['fetch', '-q', '--depth', '1', 'origin', 'gh-pages']); const l = await git(['ls-tree', '--name-only', 'FETCH_HEAD']); if (!l.split('\n').includes(MARQUE)) throw new Error('La branche gh-pages contient déjà autre chose : rien n’a été écrasé.'); bail += sha; }
  await git(['add', '-A']); await git(['-c', 'user.name=Les 3000 des Pyrénées', '-c', 'user.email=publication@localhost', 'commit', '-q', '-m', `Publication du ${new Date().toLocaleDateString('fr-FR')}`]);
  await git(['push', `--force-with-lease=${bail}`, 'origin', 'gh-pages']);
  c.dernierePublication = new Date().toISOString(); fs.writeFileSync(CONF, JSON.stringify(c, null, 1)); return { ...v, adresse: c.adresse };
}
