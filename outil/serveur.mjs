// Outil d'ajout, accessible seulement depuis ce PC (127.0.0.1).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { spawn } from 'node:child_process';
import * as S from './stockage.mjs'; import { lireTrace, lirePhoto, instant, activiteDepuis } from './fichiers.mjs'; import { calculer, positionALHeure } from '../site/js/gpx.js'; import * as P from './publier.mjs'; import * as C from './cardio.mjs'; import { relever } from './meteo.mjs'; import * as I from './infos.mjs'; import { baliser } from './balisage.mjs';
const PORT = +(process.env.LES3000_PORT ?? 3300), MAX = 150 * 1048576;
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', mjs: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', webmanifest: 'application/manifest+json', webp: 'image/webp', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2', txt: 'text/plain; charset=utf-8', gpx: 'application/gpx+xml' };
const attente = new Map(); // fichiers déposés mais pas encore enregistrés
const garder = v => { const j = crypto.randomBytes(9).toString('hex'); attente.set(j, { ...v, quand: Date.now() }); for (const [k, x] of attente) if (Date.now() - x.quand > 6 * 3600e3) attente.delete(k); return j; };
const prendre = (j, genre) => { const v = attente.get(j); if (!v || v.genre !== genre) throw new Refus('Ce fichier a expiré : dépose-le à nouveau.'); return v; };
class Refus extends Error {}
const corps = req => new Promise((ok, non) => { const l = []; let n = 0; req.on('data', d => { n += d.length; if (n > MAX) { non(new Refus('Fichier trop gros (150 Mo maximum).')); req.destroy(); } else l.push(d); }).on('end', () => ok(Buffer.concat(l))).on('error', non); });
const exiger = (c, m) => { if (!c) throw new Refus(m); }, texte = (v, n = 200) => String(v ?? '').trim().slice(0, n), ACT = ['rando', 'ski', 'trail', 'course', 'vtt', 'velo'];
const jour = d => /^\d{4}-\d\d-\d\d$/.test(d ?? '') && !Number.isNaN(Date.parse(d)) ? d : null;
const extension = n => (path.extname(n ?? '').toLowerCase().match(/^\.[a-z0-9]{2,5}$/) ?? [''])[0];
const placer = (ph, trace, cumul, decalageMin = 0) => {
  if (ph.lat != null) return { lat: +ph.lat.toFixed(6), lon: +ph.lon.toFixed(6), placement: 'position' };
  const t = instant(ph.heure, ph.decalage); if (t == null || !trace) return { lat: null, lon: null, placement: 'aucun' };
  const p = positionALHeure(trace, cumul, t + decalageMin * 60000); return p ? { lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6), km: +(p.position / 1000).toFixed(2), placement: 'heure' } : { lat: null, lon: null, placement: 'aucun' };
};
const traceDe = (jeton, id) => jeton ? prendre(jeton, 'trace').trace : id && S.idValide(id) && fs.existsSync(S.fichiersTrace(id)[0]) ? S.lireTracePubliee(id) : null;
function enregistrerPhotos(liste, anciennes, trace, decalage) {
  const cumul = trace ? calculer(trace).cumul : null, r = [];
  for (const p of liste ?? []) {
    if (p.jeton) { const a = prendre(p.jeton, 'photo'), id = S.nouvelId(), [g, m] = S.fichiersPhoto(id); fs.writeFileSync(g, a.grande); fs.writeFileSync(m, a.petite); fs.writeFileSync(path.join(S.ORIGINAUX, 'photos', id + extension(a.nom)), a.original); const { placement, lat, lon } = placer(a, trace, cumul, decalage); const t = instant(a.heure, a.decalage); r.push({ id, legende: texte(p.legende), lat, lon, placement, date: t ? new Date(t).toISOString() : null }); }
    else { const a = anciennes.find(x => x.id === p.id); if (a) r.push({ ...a, legende: texte(p.legende) }); }
  }
  for (const a of anciennes) if (!r.some(x => x.id === a.id)) S.jeter(...S.fichiersPhoto(a.id)); return r;
}
// après un changement de mes sorties : revoir les passages des parcours de ces sommets
const passages = (...l) => { const ids = new Set(l.flat()), d = S.lireJson('parcours.json', { parcours: [], recherches: {} }), c = d.parcours.filter(p => ids.has(p.sommet)); if (!c.length) return; I.majSorties(c, S.lireJson('sorties.json', [])); S.ecrireJson('parcours.json', d); };
const purger = liste => { for (const x of liste) attente.delete(x); };
const API = {
  async etat() { const c = P.config(); return { depot: c.depot ?? null, adresse: c.adresse ?? null, dernierePublication: c.dernierePublication ?? null }; },
  async analyser(q, b) {
    let trace; try { trace = await lireTrace(b); } catch (e) { return { refus: [e.message], alertes: [] }; }
    const genre = q.get('genre') === 'parcours' ? 'parcours' : 'sortie', activite = ACT.includes(q.get('activite')) ? q.get('activite') : activiteDepuis(trace.type), id = q.get('ancien');
    const ancien = id ? (genre === 'parcours' ? S.lireJson('parcours.json', { parcours: [] }).parcours : S.lireJson('sorties.json', [])).find(x => x.id === id) : null;
    const { r } = S.analyser(trace, { genre, activite, sommet: q.get('sommet'), ancien }); if (r.refus.length) return r;
    return { ...r, jeton: garder({ genre: 'trace', trace, original: b, nom: texte(q.get('nom')) }), nom: trace.nom, activite, garmin: I.lireOrigine(b).garmin, cardio: genre === 'sortie' && trace.points.some(p => p.fc != null) };
  },
  async photo(q, b) { let p; try { p = await lirePhoto(b); } catch { throw new Refus('Photo illisible ou format non pris en charge.'); } const j = garder({ genre: 'photo', ...p, original: b, nom: texte(q.get('nom')) }); return { jeton: j, heure: p.heure, decalage: p.decalage, position: p.lat != null }; },
  async placer(q, b) { const c = JSON.parse(b), t = traceDe(c.trace, c.sortie), cumul = t ? calculer(t).cumul : null; return c.photos.map(j => placer(prendre(j, 'photo'), t, cumul, +c.decalage || 0)); },
  async sortie(q, b) {
    const c = JSON.parse(b), l = S.lireJson('sorties.json', []), ancien = c.id ? l.find(x => x.id === c.id) : null; exiger(!c.id || ancien, 'Sortie introuvable.'); exiger(ACT.includes(c.activite), 'Choisis une activité.'); exiger(texte(c.nom), 'Donne un nom à la sortie.');
    const trace = traceDe(c.trace, ancien?.id); exiger(trace, 'Dépose un fichier GPX ou FIT.');
    const { r } = S.analyser(trace, { genre: 'sortie', activite: c.activite, ancien }); if (c.trace) exiger(!(r.alertes.length || r.perdus?.length) || c.confirme, 'Les alertes doivent être confirmées.');
    const id = ancien?.id ?? `${(r.stats.debut ?? new Date().toISOString()).slice(0, 10)}-${S.slug(c.nom)}-${S.nouvelId().slice(0, 4)}`;
    const refusees = new Set(c.sommetsRetires ?? []), s = { id, nom: texte(c.nom), activite: c.activite, date: r.stats.debut ?? jour(c.date), sommets: r.atteints.map(a => a.id).filter(i => !refusees.has(i)), recit: texte(c.recit, 8000), stats: r.stats, photos: enregistrerPhotos(c.photos, ancien?.photos ?? [], trace, +c.decalage || 0), ...(ancien?.cardioPublic && !c.trace ? { cardioPublic: true } : {}) };
    const meteo = c.trace || !ancien?.meteo ? await relever(trace).catch(e => { console.log('Météo non récupérée :', e.message); return null; }) : ancien.meteo; if (meteo) s.meteo = meteo;
    if (c.trace) { const a = prendre(c.trace, 'trace'); if (ancien) { S.jeter(...S.fichiersTrace(id)); C.oublier(id); } S.ecrireTrace(id, trace, s.nom); fs.writeFileSync(path.join(S.ORIGINAUX, 'traces', `${id}-${Date.now()}${extension(a.nom) || '.gpx'}`), a.original); }
    S.ecrireJson('sorties.json', ancien ? l.map(x => x.id === id ? s : x) : [...l, s]); passages(s.sommets, ancien?.sommets); purger([c.trace, ...(c.photos ?? []).map(p => p.jeton)]); return s;
  },
  async validation(q, b) {
    const c = JSON.parse(b), v = S.lireJson('validations.json', {}); exiger(S.sommets().some(s => s.id === c.id), 'Sommet inconnu.');
    if (c.valide) v[c.id] = { date: jour(c.date), photos: enregistrerPhotos(c.photos, v[c.id]?.photos ?? [], null, 0) }; else { for (const p of v[c.id]?.photos ?? []) S.jeter(...S.fichiersPhoto(p.id)); delete v[c.id]; }
    S.ecrireJson('validations.json', v); return v[c.id] ?? {};
  },
  async infos() { const d = S.lireJson('parcours.json', { parcours: [], recherches: {} }), pannes = await I.actualiser(d.parcours, S.lireJson('sorties.json', [])); S.ecrireJson('parcours.json', d); return { pannes }; },
  async parcours(q, b) {
    const c = JSON.parse(b), d = S.lireJson('parcours.json', { parcours: [], recherches: {} }), ancien = c.id ? d.parcours.find(x => x.id === c.id) : null; exiger(!c.id || ancien, 'Parcours introuvable.'); const sommet = ancien?.sommet ?? c.sommet, activite = ancien?.activite ?? c.activite;
    exiger(S.sommets().some(s => s.id === sommet), 'Sommet inconnu.'); exiger(['rando', 'trail', 'ski'].includes(activite), 'Choisis randonnée, trail ou ski de rando.');
    const trace = traceDe(c.trace, ancien?.id); exiger(trace, 'Dépose un fichier GPX ou FIT.'); const { r } = S.analyser(trace, { genre: 'parcours', activite, sommet, ancien }); exiger(!r.refus.length, r.refus[0]); if (c.trace) exiger(!r.alertes.length || c.confirme, 'Les alertes doivent être confirmées.');
    const id = ancien?.id ?? `p-${sommet}-${activite}-${S.nouvelId().slice(0, 5)}`, min = Math.round(+c.dureeMinutes); if (min > 0 && min < 6000 && Math.abs(min * 60 - r.stats.duree) > 59) { r.stats.duree = min * 60; r.stats.dureeEstimee = false; r.stats.dureeCorrigee = true; }
    const alertes = (Array.isArray(c.alertes) ? c.alertes : ancien?.alertes ?? []).filter(a => ['escalade', 'rappel', 'neige', 'glacier', 'crete'].includes(a.type)).map(a => ({ type: a.type, texte: texte(a.texte, 400) || 'signalé', ...(Number.isFinite(a.km) ? { km: a.km } : {}) }));
    // accès : si la trace change, le parking est celui du nouveau départ et redevient « à vérifier », sauf choix de ma part
    const va = c.trace ? null : ancien?.acces, pt = trace.points[0], note = texte(c.accesNote, 600), memeNote = va && note === (va.notes ?? []).join(' '), choixAcces = ['libre', 'verifier', 'reglemente'].includes(c.acces) ? c.acces : null;
    const acces = { parking: texte(c.depart) || va?.parking || null, route: va?.route ?? null, lat: va?.lat ?? +pt.lat.toFixed(5), lon: va?.lon ?? +pt.lon.toFixed(5), altitude: va?.altitude ?? (pt.ele == null ? null : Math.round(pt.ele)), statut: choixAcces ?? va?.statut ?? 'verifier', notes: memeNote ? va.notes : note ? [note] : [], sources: memeNote ? va.sources ?? [] : [], ...(choixAcces === 'libre' || (va?.moi && !choixAcces) ? { moi: true } : {}) };
    const type = r.stats.boucle ? (ancien?.type === 'boucle' || c.type === 'boucle' ? 'boucle' : 'aller-retour') : 'traversée', balisage = c.trace || !ancien?.balisage ? baliser(trace.points, calculer(trace).cumul, type, 25) : ancien.balisage;
    const moi = c.trace || ['garmin', 'fichier'].includes(ancien.source?.type), page = texte(c.sourceUrl, 500), of = c.trace ? I.lireOrigine(prendre(c.trace, 'trace').original) : null; exiger(!moi || !page || /^https?:\/\/[^\s]+$/.test(page), 'Le lien de la page d’origine doit commencer par https://.');
    const tOrig = c.origine === 'garmin' ? 'garmin' : 'fichier', origine = moi ? { type: tOrig, nom: texte(c.source) || (tOrig === 'garmin' ? 'Ma sortie Garmin' : 'Mon fichier'), ...(page ? { url: page } : {}), ...(texte(c.licence, 120) ? { licence: texte(c.licence, 120) } : {}) } : ancien.source;
    const t0 = trace.points[0].t, infos = c.trace ? { trace: { type: 'source', date: of.date ?? (of.garmin && t0 ? new Date(t0).toISOString().slice(0, 10) : null) }, sortie: null, camptocamp: null, maj: I.aujourdhui() } : ancien.infos;
    const p = { ...(ancien ?? {}), acces, balisage, id, sommet, activite, nom: texte(c.nom) || 'Parcours', depart: texte(c.depart) || null, type: r.stats.boucle ? (ancien?.type === 'boucle' || c.type === 'boucle' ? 'boucle' : 'aller-retour') : 'traversée', difficulte: { ...(ancien?.difficulte ?? {}), texte: texte(c.difficulte) || null }, alertes, source: origine, infos, statut: c.valide ? 'validé' : 'à vérifier', stats: r.stats };
    if (c.trace) { const a = prendre(c.trace, 'trace'); if (ancien) S.jeter(...S.fichiersTrace(id)); S.ecrireTrace(id, trace, p.nom, `Source : ${p.source.nom.replace(/garmin( connect)?/gi, 'montre GPS')}`); fs.writeFileSync(path.join(S.ORIGINAUX, 'traces', `${id}-${Date.now()}${extension(a.nom) || '.gpx'}`), a.original); }
    // un parcours ajouté par moi passe en référence pour cette activité
    d.parcours = ancien ? d.parcours.map(x => x.id === id ? p : x) : [p, ...d.parcours]; I.majSorties([p], S.lireJson('sorties.json', [])); S.ecrireJson('parcours.json', d); purger([c.trace]); return p;
  },
  async supprimer(q, b) {
    const c = JSON.parse(b); exiger(S.idValide(c.id), 'Identifiant invalide.');
    if (c.genre === 'sortie') { const l = S.lireJson('sorties.json', []), s = l.find(x => x.id === c.id); exiger(s, 'Sortie introuvable.'); S.ecrireJson('sorties.json', l.filter(x => x !== s)); S.jeter(...S.fichiersTrace(s.id), ...s.photos.flatMap(p => S.fichiersPhoto(p.id))); C.oublier(s.id); passages(s.sommets); }
    else { const d = S.lireJson('parcours.json', { parcours: [] }); exiger(d.parcours.some(x => x.id === c.id), 'Parcours introuvable.'); d.parcours = d.parcours.filter(x => x.id !== c.id); S.ecrireJson('parcours.json', d); S.jeter(...S.fichiersTrace(c.id)); } return {};
  },
  async cardio(q, b) { const { id } = JSON.parse(b); exiger(S.lireJson('sorties.json', []).some(s => s.id === id), 'Sortie introuvable.'); return { cardio: await C.lire(id), fcMax: C.fcMax() }; },
  async fcmax(q, b) { const v = JSON.parse(b).fcMax; exiger(v === null || (Number.isInteger(v) && v >= 100 && v <= 240), 'Indique une FC max entre 100 et 240.'); C.reglerFcMax(v); return { fcMax: v }; },
  async cardiopublic(q, b) {
    const c = JSON.parse(b), l = S.lireJson('sorties.json', []), s = l.find(x => x.id === c.id); exiger(s, 'Sortie introuvable.'); exiger(c.publier !== true || (c.confirme === true && await C.lire(s.id)), 'Confirme la publication du cardio.');
    if (c.publier === true) s.cardioPublic = true; else delete s.cardioPublic; S.ecrireJson('sorties.json', l); return { publier: !!s.cardioPublic };
  },
  async meteo(q, b) {
    const { id } = JSON.parse(b), l = S.lireJson('sorties.json', []), s = l.find(x => x.id === id); exiger(s, 'Sortie introuvable.'); let m; try { m = await relever(S.lireTracePubliee(id)); } catch (e) { throw new Refus(`Météo indisponible (${e.message}). Réessaie plus tard.`); }
    exiger(m, 'Cette trace n’a pas d’horaires : météo impossible à estimer.'); s.meteo = m; S.ecrireJson('sorties.json', l); return {};
  },
  async sentinel(q, b) {
    const c = JSON.parse(b), r = S.reglages(), i = texte(c.instance).toLowerCase(); if (!i) delete r.sentinel; else { exiger(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(i), 'Identifiant attendu : 36 caractères, comme 1a2b3c4d-…. Ne colle jamais ton mot de passe ici.'); exiger(/^[A-Za-z0-9_-]{1,60}$/.test(c.couche ?? ''), 'Nom de couche invalide.'); r.sentinel = { instance: i, couche: c.couche }; }
    S.ecrireJson('reglages.json', r); return {};
  },
  async preparer() { return P.preparer(); }, async configurer(q, b) { try { return P.configurer(JSON.parse(b).depot); } catch (e) { throw new Refus(e.message); } }, async publier() { try { return await P.publier(); } catch (e) { throw new Refus(e.message); } },
};
let file = Promise.resolve(); // une écriture à la fois
const hotes = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`]);
const serveur = http.createServer(async (req, res) => {
  const repondre = (code, c, type = TYPES.json) => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Cross-Origin-Resource-Policy': 'same-origin' }); res.end(c); };
  try {
    if (!hotes.has(req.headers.host)) return repondre(403, '{}'); const u = new URL(req.url, `http://${req.headers.host}`);
    if (u.pathname.startsWith('/api/')) {
      const a = u.pathname.slice(5); if (a.startsWith('apercu/')) { const v = attente.get(a.slice(7)); return v?.petite ? repondre(200, v.petite, 'image/webp') : repondre(404, '{}'); }
      // l'en-tête spécial empêche un autre site ouvert dans le navigateur d'agir ici
      if (!Object.hasOwn(API, a) || req.method !== 'POST' || req.headers['x-outil'] !== '3000' || (req.headers.origin && !hotes.has(req.headers.origin.replace('http://', '')))) return repondre(403, '{"erreur":"Demande refusée."}');
      const b = await corps(req), tache = () => API[a](u.searchParams, b); const r = await (a === 'photo' || a === 'analyser' ? tache() : (file = file.catch(() => {}).then(tache))); return repondre(200, JSON.stringify(r));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return repondre(405, '{}');
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html'; const [base, rel] = p.startsWith('/data/') ? [S.DATA, p.slice(6)] : p.startsWith('/outil/') ? [path.join(S.RACINE, 'outil', 'web'), p.slice(7)] : [path.join(S.RACINE, 'site'), p.slice(1)];
    const f = path.resolve(base, rel); if (!f.startsWith(base + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return repondre(404, 'Introuvable', TYPES.txt);
    let c = fs.readFileSync(f); if (p === '/index.html') c = c.toString().replace('</head>', '<link rel="stylesheet" href="/outil/outil.css"></head>').replace('<script type="module" src="js/app.js"></script>', '<script type="module" src="/outil/outil.js"></script>');
    repondre(200, c, TYPES[path.extname(f).slice(1)] ?? 'application/octet-stream');
  } catch (e) { if (!(e instanceof Refus)) console.error(e); repondre(e instanceof Refus ? 400 : 500, JSON.stringify({ erreur: e instanceof Refus ? e.message : 'Erreur inattendue. Rien n’a été perdu ; le détail est dans la fenêtre noire.' })); }
});
const ouvrir = () => { if (process.env.LES3000_SANS_NAVIGATEUR) return; spawn('cmd', ['/c', 'start', '', `http://localhost:${PORT}/`], { detached: true, stdio: 'ignore', windowsHide: true }).unref(); };
serveur.on('error', e => { if (e.code === 'EADDRINUSE') { console.log("L'outil est déjà ouvert : je rouvre la page."); ouvrir(); setTimeout(() => process.exit(0), 1500); } else throw e; });
serveur.listen(PORT, '127.0.0.1', () => { console.log(`\n  Les 3000 des Pyrénées : outil prêt.\n  Page : http://localhost:${PORT}/\n  Garde cette fenêtre ouverte pendant que tu travailles. Ferme-la pour arrêter.\n`); ouvrir(); });
