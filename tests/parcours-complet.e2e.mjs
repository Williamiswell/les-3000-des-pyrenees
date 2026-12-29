// Tests de bout en bout de l'outil, en parallèle, chacun sur des données jetables.
// node tests/parcours-complet.e2e.mjs <gpx passant au Canigou> <dossier photos> <dossier captures>
import { chromium } from 'playwright'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import assert from 'node:assert/strict';
const [,, gpx, dosPhotos, cap] = process.argv, R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'); let echecs = 0;
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] });
async function partie(nom, port, f) {
  const t = fs.mkdtempSync(path.join(os.tmpdir(), 'les3000-')); fs.mkdirSync(`${t}/data`); fs.copyFileSync(`${R}/data/sommets.json`, `${t}/data/sommets.json`); fs.copyFileSync(`${R}/data/reglages.json`, `${t}/data/reglages.json`);
  const s = spawn(process.execPath, ['outil/serveur.mjs'], { cwd: R, env: { ...process.env, LES3000_DATA: `${t}/data`, LES3000_ORIGINAUX: `${t}/orig`, LES3000_PUBLICATION: `${t}/pub`, LES3000_CONF: `${t}/config.json`, LES3000_SANS_NAVIGATEUR: '1', LES3000_PORT: port } });
  await new Promise(r => s.stdout.once('data', r)); const err = [], p = await b.newPage({ viewport: { width: 1440, height: 900 } }), url = `http://localhost:${port}/`, api = (a, c) => fetch(`${url}api/${a}`, { method: 'POST', headers: { 'X-Outil': '3000' }, body: c });
  p.setDefaultTimeout(12000); p.on('pageerror', e => err.push(e.message)); p.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && err.push(m.text()));
  const ok = m => console.log(`✔ ${nom} : ${m}`); try { await f({ p, url, ok, api, t }); assert.deepEqual(err, []); } catch (e) { echecs++; console.log(`✖ ${nom} : ${e.message.slice(0, 600)}`); await p.screenshot({ path: `${cap}/echec-${port}.png` }).catch(() => {}); } finally { await p.close(); s.kill(); await new Promise(r => setTimeout(r, 300)); fs.rmSync(t, { recursive: true, force: true }); }
}
const msg = (p, t) => p.waitForFunction(x => document.querySelector('#message.visible')?.textContent.includes(x), t);
await Promise.all([
partie('sortie', 3411, async ({ p, url, ok, api }) => {
  await p.goto(url + '#/recap'); await p.click('[data-act=sortie]'); await p.setInputFiles('#dep-trace input', gpx); await p.waitForSelector('#profil svg'); assert.equal(await p.inputValue('#nom'), 'Casteil Randonnée'); assert.match(await p.textContent('#atteints'), /Canigou/); ok('Canigou détecté');
  await p.setInputFiles('#dep-photos input', fs.readdirSync(dosPhotos).filter(f => /jpe?g|heic/i.test(f)).slice(0, 5).map(f => `${dosPhotos}/${f}`)); await p.waitForFunction(() => [...document.querySelectorAll('.photo-edit small')].filter(e => /Placée/.test(e.textContent)).length === 5, null, { timeout: 30000 }); await p.screenshot({ path: `${cap}/e2e-editeur.png` }); ok('5 photos placées par l’heure');
  await p.click('.barre-bas [data-act=ok]'); await p.waitForSelector('.ecran-sortie .photo-carte'); await p.waitForTimeout(2500); await p.screenshot({ path: `${cap}/e2e-sortie.png` });
  await p.goto(url + '#/sommet/canigou'); await p.waitForSelector('.etat-valide'); assert.match(await p.textContent('.etat-valide'), /31 octobre 2026/); await p.goto(url + '#/recap'); await p.waitForSelector('.gros'); assert.equal((await p.textContent('.gros')).trim(), '1 / 221'); assert.match(await p.textContent('.chiffres'), /30,0 km/); ok('récap 1 / 221, 30,0 km');
  const v = await (await api('preparer', '{}')).json(); assert.deepEqual(v.problemes, []); ok(`publication contrôlée : ${v.fichiers} fichiers, ${(v.taille / 1048576).toFixed(1)} Mo`);
  // modifier : décocher le sommet puis changer le nom ne doit pas le recocher
  await p.click('.ligne-sortie'); await p.click('[data-act=modifier]'); await p.uncheck('[data-s=canigou]'); await p.fill('#nom', 'Nouveau nom'); await p.click('.barre-bas [data-act=ok]'); await msg(p, 'enregistrée'); let l = await (await fetch(url + 'data/sorties.json')).json(); assert.deepEqual([l[0].sommets, l[0].nom, l[0].photos.length], [[], 'Nouveau nom', 5]);
  await p.click('[data-act=modifier]'); await p.fill('#nom', 'Encore'); await p.click('.barre-bas [data-act=ok]'); await msg(p, 'enregistrée'); l = await (await fetch(url + 'data/sorties.json')).json(); assert.deepEqual(l[0].sommets, []); ok('modification conservée');
  await p.click('[data-act=supprimer]'); await p.click('#dlg-oui'); await msg(p, 'supprimée'); assert.equal((await p.textContent('.gros')).trim(), '0 / 221'); ok('suppression');
}),
partie('parcours', 3412, async ({ p, url, ok }) => {
  await p.goto(url + '#/sommet/carlit'); await p.click('[data-act=ajouter]'); await p.setInputFiles('#dep-trace input', gpx); await p.waitForSelector('.controle.refus'); ok('parcours loin du sommet refusé');
  await p.goto(url + '#/sommet/canigou'); await p.click('[data-act=ajouter]'); await p.setInputFiles('#dep-trace input', gpx); await p.waitForSelector('#profil svg'); await p.check('[data-al=escalade]'); await p.fill('[data-at=escalade]', 'cheminée'); await p.fill('#nom', 'Parcours test'); await p.click('.barre-bas [data-act=ok]'); await p.waitForSelector('.alertes .fort'); assert.match(await p.textContent('.alertes'), /À vérifier[\s\S]*cheminée[\s\S]*Difficulté non renseignée/); ok('alertes visibles sur la fiche');
  await p.click('#dl'); await p.waitForSelector('#dlg-oui'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dlg-oui')]); const g = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(!/hr>|Garmin|extensions/.test(g) && g.includes('<trkpt')); ok('avertissement puis GPX nettoyé');
  await p.click('[data-act=supprimer]'); await p.click('#dlg-oui'); await p.waitForSelector('.a-venir'); ok('parcours supprimé');
}),
partie('validation et sécurité', 3413, async ({ p, url, ok, api }) => {
  await p.goto(url + '#/sommet/aneto'); await p.click('[data-act=valider]'); await p.click('dialog [data-act=ok]'); await p.waitForSelector('.etat-valide'); await p.goto(url + '#/recap'); await p.waitForSelector('.gros'); assert.equal((await p.textContent('.gros')).trim(), '1 / 221'); assert.match(await p.textContent('.chiffres'), /– km/); ok('validation manuelle sans date, sans distance');
  await p.goto(url + '#/sommet/aneto'); await p.click('[data-act=valider]'); await p.click('dialog [data-act=retirer]'); await p.click('#dlg-oui'); await p.waitForFunction(() => !document.querySelector('.etat-valide')); ok('validation retirée');
  for (const o of [{}, { 'X-Outil': '3000', Origin: 'https://exemple.org' }]) assert.equal((await fetch(url + 'api/supprimer', { method: 'POST', headers: o, body: '{}' })).status, 403);
  for (const c of ['data/..%2f..%2fpackage.json', 'outil/..%2fserveur.mjs', '..%2fpackage.json']) assert.equal((await fetch(url + c)).status, 404); const hote = await new Promise(r => http.get(url, { agent: false, headers: { Host: 'pirate.exemple' } }, x => { x.resume(); r(x.statusCode); }).on('error', () => {})); assert.equal(hote, 403);
  assert.equal((await api('supprimer', '{"genre":"sortie","id":"../x"}')).status, 400); const r = await (await api('analyser', 'pas un gpx')).json(); assert.equal(r.refus.length, 1); ok('accès extérieurs et fichiers invalides refusés');
})]);
await b.close(); console.log(echecs ? `${echecs} échec(s)` : 'Tout est bon'); process.exit(echecs ? 1 : 0);
