// Profil altimétrique dessiné à partir de la trace, avec lecture au doigt ou à la souris.
import { h, nb, km, metres } from './ui.js';
const L = 640, H = 270, G = 70, D = 14, HT = 26, B = 34;
export function dessinerProfil(t, reperes = []) {
  const p = t.points.filter(q => q[2] != null); if (p.length < 2) return h`<p class="vide">Pas d’altitude dans ce fichier : profil impossible.</p>`;
  const total = p.at(-1)[3] || 1; let lo = Math.min(...p.map(q => q[2])), hi = Math.max(...p.map(q => q[2]));
  const pas = [50, 100, 200, 250, 500, 1000].find(s => (hi - lo) / s <= 4) ?? 1000; lo = Math.floor(lo / pas) * pas; hi = Math.max(lo + pas, Math.ceil(hi / pas) * pas);
  const X = d => G + (L - G - D) * d / total, Y = a => HT + (H - HT - B) * (1 - (a - lo) / (hi - lo));
  const kmT = total / 1000, pk = [.5, 1, 2, 5, 10, 20, 50].find(s => kmT / s <= 6) ?? 100, gr = [], ab = [];
  for (let a = lo; a <= hi; a += pas) gr.push(a); for (let k = 0; k <= kmT; k += pk) ab.push(k);
  const ligne = p.map((q, i) => `${i ? 'L' : 'M'}${X(q[3]).toFixed(1)} ${Y(q[2]).toFixed(1)}`).join(''), m = p.reduce((a, q) => q[2] > a[2] ? q : a);
  return h`<figure class="profil"><svg viewBox="0 0 ${L} ${H}" role="img" aria-label="Profil altimétrique : de ${nb(p[0][2])} m à ${nb(m[2])} m, sur ${km(total)}">
    <defs><linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F07F2F" stop-opacity=".45"/><stop offset="1" stop-color="#F07F2F" stop-opacity=".08"/></linearGradient></defs>
    ${gr.map(a => h`<line class="g" x1="${G}" x2="${L - D}" y1="${Y(a)}" y2="${Y(a)}"/><text x="${G - 8}" y="${Y(a) + 5}" text-anchor="end">${nb(a)} m</text>`)}
    ${ab.map(k => h`<text x="${X(k * 1000)}" y="${H - 10}" text-anchor="middle">${nb(k, pk < 1 ? 1 : 0)}${k === 0 ? ' km' : ''}</text>`)}
    <path d="${ligne}L${X(total)} ${H - B}L${X(p[0][3])} ${H - B}Z" fill="url(#pg)"/><path d="${ligne}" class="trait"/>
    ${reperes.map(r => h`<g class="repere ${r.type}"><line x1="${X(r.m)}" x2="${X(r.m)}" y1="${HT - 6}" y2="${H - B}"/><path d="M${X(r.m)} ${HT - 20}l9 15h-18z"/><title>${r.texte}</title></g>`)}
    <circle cx="${X(m[3])}" cy="${Y(m[2])}" r="8" class="haut"/><g class="lecture" hidden><line y1="${HT}" y2="${H - B}"/><circle r="6"/></g></svg><figcaption>Touche le profil pour lire l’altitude.</figcaption></figure>`;
}
export function animerProfil(fig, t, surPoint, libre = () => true) {
  if (!fig) return; const svg = fig.querySelector('svg'), g = fig.querySelector('.lecture'), cap = fig.querySelector('figcaption'), p = t.points.filter(q => q[2] != null), total = p.at(-1)[3] || 1;
  const chemin = fig.querySelector('.trait').getAttribute('d').slice(1).split('L').map(s => s.split(' ').map(Number));
  const aDistance = d => { let a = 0, b = p.length - 1; while (a < b) { const m = (a + b) >> 1; if (p[m][3] < d) a = m + 1; else b = m; } return a; };
  const lire = e => { if (e.type === 'pointermove' && !e.buttons && !libre()) return; const r = svg.getBoundingClientRect(), d = ((e.clientX - r.left) * L / r.width - G) / (L - G - D) * total, a = aDistance(d); montrer(a); surPoint(p[a]); };
  const montrer = a => { g.removeAttribute('hidden'); const [x, y] = chemin[a]; g.querySelector('line').setAttribute('x1', x); g.querySelector('line').setAttribute('x2', x); g.querySelector('circle').setAttribute('cx', x); g.querySelector('circle').setAttribute('cy', y); cap.textContent = `Km ${nb(p[a][3] / 1000, 1)} : ${metres(Math.round(p[a][2]))}`; };
  svg.addEventListener('pointerdown', lire); svg.addEventListener('pointermove', lire);
  return { montrer: d => montrer(aDistance(d)) }; // le repère reste où le doigt s'est levé
}
