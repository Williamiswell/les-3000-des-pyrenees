// Lecture d'une sortie : le point avance sur la carte et sur le profil, au rythme réel accéléré.
import { h, $, poser, icone, nb, metres } from './ui.js';
const DUREE = 60; // secondes pour toute la trace, à vitesse normale
export function creerLecteur(el, t, debut, { surPoint, surCourbe, avantLecture, suivre }) {
  const p = t.points, temps = p.every(q => q[4] != null) && p.at(-1)[4] > p[0][4], axe = temps ? 4 : 3, fin = p.at(-1)[axe], t0 = debut ? Date.parse(debut) : NaN; if (p.length < 2) return null;
  let v = p[0][axe], joue = false, avant = 0, vitesse = 1;
  poser(el, h`<div class="lecteur-ligne"><button class="btn lire" type="button">${icone('lire')} <span>Lecture</span></button><label class="vitesse"><span class="cache">Vitesse de lecture</span><select>${[.25, .5, 1, 2, 4].map(x => h`<option value="${x}" ${x === 1 ? h`selected` : ''}>× ${nb(x, x < 1 ? (x === .5 ? 1 : 2) : 0)}</option>`)}</select></label></div><p class="lecteur-texte"></p>`);
  const b = $('.lire', el), txt = $('.lecteur-texte', el);
  const point = () => { let a = 0, z = p.length - 1; while (a < z) { const m = (a + z) >> 1; if (p[m][axe] < v) a = m + 1; else z = m; } const q = p[a], o = p[Math.max(0, a - 1)], f = q[axe] > o[axe] ? (v - o[axe]) / (q[axe] - o[axe]) : 1; return [0, 1, 2, 3, 4].map(i => o[i] == null || q[i] == null ? q[i] : o[i] + (q[i] - o[i]) * f); };
  const montrer = () => { const q = point(), hr = temps && !Number.isNaN(t0) ? new Date(t0 + q[4] * 1000).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' }) : 'Heure inconnue'; txt.textContent = `${hr} · km ${nb(q[3] / 1000, 1)} · ${q[2] == null ? 'altitude inconnue' : metres(Math.round(q[2]))}`; return q; };
  const etat = j => { joue = j; el.dataset.lecture = j ? '1' : ''; poser(b, h`${icone(j ? 'pause' : 'lire')} <span>${j ? 'Pause' : 'Lecture'}</span>`); };
  const pas = m => { if (!joue || !el.isConnected) return; v = Math.min(fin, v + Math.min(.1, (m - avant) / 1000) * vitesse * (fin - p[0][axe]) / DUREE); avant = m; const q = montrer(); surPoint(q); surCourbe(q); suivre(q); if (v >= fin) return etat(false); requestAnimationFrame(pas); };
  b.onclick = () => { if (joue) return etat(false); if (v >= fin) v = p[0][axe]; avantLecture?.(); etat(true); avant = performance.now(); requestAnimationFrame(pas); };
  $('select', el).onchange = e => { vitesse = +e.target.value; }; montrer();
  // place la lecture là où le doigt s'est posé sur le profil
  return { enLecture: () => joue, placer(d) { const q = p.reduce((m, x) => Math.abs(x[3] - d) < Math.abs(m[3] - d) ? x : m); v = q[axe]; montrer(); } };
}
