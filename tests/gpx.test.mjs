import test from 'node:test'; import assert from 'node:assert/strict';
import { lireGPX, calculer, controler, sommetsAtteints, traceLegere, ecrireGPX, positionALHeure, estimerDuree } from '../site/js/gpx.js';
const S = { id: 'x', nom: 'Test', latitude: 42.7, longitude: 0.5 };
const gpx = (pts, ext = '') => `<?xml version="1.0"?><gpx creator="Garmin"><trk><name>A &amp; B</name><type>hiking</type><trkseg>${pts.map(p => `<trkpt lat="${p[0]}" lon="${p[1]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ''}${p[3] != null ? `<time>${new Date(p[3]).toISOString()}</time>` : ''}${ext}</trkpt>`).join('')}</trkseg></trk></gpx>`;
// montée de 100 points, 0,0001° par minute environ 11 m, puis retour
const T0 = Date.UTC(2026, 6, 1, 6);
const montee = Array.from({ length: 101 }, (_, i) => [42.69 + i * .0001, .5, 2000 + i * 10, T0 + i * 20000]);
const ar = [...montee, ...montee.slice(0, -1).reverse().map((p, i) => [p[0], p[1], p[2], T0 + (101 + i) * 20000])];
test('statistiques aller-retour', () => {
  const t = lireGPX(gpx(ar)), c = calculer(t);
  assert.equal(t.nom, 'A & B'); assert.ok(Math.abs(c.stats.distance - 2224) < 5);
  assert.ok(Math.abs(c.stats.dplus - 1000) < 15, c.stats.dplus); assert.ok(Math.abs(c.stats.dmoins - 1000) < 15); assert.equal(c.stats.altMax, 3000);
  assert.equal(c.stats.dureeTotale, 4000); assert.equal(c.stats.boucle, true);
});
test('bruit de capteur ignoré', () => assert.equal(calculer(lireGPX(gpx(montee.map((p, i) => [p[0], p[1], 2000 + (i % 2)])))).stats.dplus, 0));
test('sommet à 50 m', () => {
  const t = lireGPX(gpx(ar)), c = calculer(t), pres = m => ({ ...S, longitude: .5 + m / (111195 * Math.cos(42.7 * Math.PI / 180)) });
  assert.equal(sommetsAtteints(t, c.cumul, [pres(49)]).length, 1); assert.equal(sommetsAtteints(t, c.cumul, [pres(51)]).length, 0);
});
test('sommet entre deux points éloignés', () => { const t = lireGPX(gpx([[42.695, .5], [42.705, .5]])); assert.equal(sommetsAtteints(t, calculer(t).cumul, [S]).length, 1); });
test('refus et alertes', () => {
  assert.throws(() => lireGPX('bonjour')); assert.throws(() => lireGPX(gpx([])));
  const loin = lireGPX(gpx([[42.5, .5], [42.6, .5]])), c = calculer(loin), r = controler(loin, c, { genre: 'parcours', sommet: S, activite: 'rando', ancien: { distance: 1000 } });
  assert.equal(r.refus.length, 1); assert.ok(r.alertes.some(a => /départ/.test(a)) && r.alertes.some(a => /altitude/.test(a)) && r.alertes.some(a => /Trou/.test(a)) && r.alertes.some(a => /30 %/.test(a)));
  const vite = lireGPX(gpx(montee.map((p, i) => [p[0] + i * .001, p[1], p[2], p[3]]))); assert.ok(controler(vite, calculer(vite), { genre: 'sortie', activite: 'rando' }).alertes.some(a => /Vitesse/.test(a)));
});
test('GPX publié sans fréquence cardiaque', () => {
  const t = lireGPX(gpx(ar, '<extensions><ns3:hr>164</ns3:hr></extensions>')), s = ecrireGPX(t, { nom: 'x<y' });
  assert.ok(!/hr|164<|Garmin|extensions/.test(s)); assert.equal(lireGPX(s).points.length, ar.length); assert.equal(calculer(lireGPX(s)).stats.dplus, calculer(t).stats.dplus);
});
test('photo placée par son heure', () => { const t = lireGPX(gpx(ar)), c = calculer(t); const p = positionALHeure(t, c.cumul, T0 + 1010000); assert.ok(Math.abs(p.lat - 42.69505) < 1e-6); assert.equal(positionALHeure(t, c.cumul, T0 - 3600000), null); });
test('trace légère', () => { const t = lireGPX(gpx(ar)), c = calculer(t), l = traceLegere(t, c.cumul); assert.ok(l.points.length < 40 && l.points.length > 3); });
test('durée estimée', () => assert.equal(estimerDuree({ distance: 8000, dplus: 600 }, { vitesse: 4, montee: 300 }), 4 * 3600));
