// Captures d'écran de contrôle : node scripts/captures.mjs <url> <dossier> route1 route2 ... (iPhone sous WebKit, PC sous Chrome, en parallèle)
// Une route peut finir par @sélecteur : l'élément est alors touché avant la capture.
import { webkit, chromium, devices } from 'playwright';
const [,, url, dos, ...routes] = process.argv; const err = new Set();
const calme = async p => { await p.waitForLoadState('networkidle', { timeout: 9000 }).catch(() => {}); await p.waitForTimeout(900); };
await Promise.all([['iphone', () => webkit.launch(), { ...devices['iPhone 14'] }], ['pc', () => chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] }), { viewport: { width: 1440, height: 900 } }]].map(async ([nom, nav, opt]) => {
  const b = await nav(), ctx = await b.newContext({ ...opt, locale: 'fr-FR' }), file = [...routes];
  await Promise.all([0, 1].map(async () => {
    const p = await ctx.newPage(); p.on('console', m => { if (m.type() === 'error') err.add(nom + ' ' + m.text().slice(0, 250)); }); p.on('pageerror', e => err.add(nom + ' ' + e.message));
    for (let r; (r = file.shift());) { const [h, act] = r.split('@'); await p.goto('about:blank'); await p.goto(`${url}#/${h}`); await calme(p); if (act) { await p.click(act); await calme(p); }
      await p.screenshot({ path: `${dos}/${nom}-${h.replace(/\W+/g, '_')}${act ? '_a' : ''}.png` }); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) err.add(`${nom} ${h} : déborde en largeur`); }
  })); await b.close();
}));
console.log(err.size ? [...err].join('\n') : 'Aucune erreur');
