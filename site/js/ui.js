// Petits outils d'affichage communs.
class Brut { constructor(s) { this.s = s; } toString() { return this.s; } }
const ech = v => v == null || v === false ? '' : v instanceof Brut ? v.s : Array.isArray(v) ? v.map(ech).join('') : String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const h = (t, ...v) => new Brut(t.reduce((a, s, i) => a + s + (i < v.length ? ech(v[i]) : ''), ''));
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const poser = (el, contenu) => { el.innerHTML = ech(contenu); return el; };

const I = {
  carte: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.500C19 14.800 12 21 12 21Z"/><circle cx="12" cy="9.500" r="2.500"/>', recap: '<path d="M5 20v-6M12 20V9M19 20V4"/>',
  coeur: '<path d="M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20Z"/>', profil: '<circle cx="12" cy="8" r="4"/><path d="M4.500 21c.6-4 3.500-6.500 7.500-6.500s6.900 2.500 7.500 6.500"/>',
  loupe: '<circle cx="11" cy="11" r="6.500"/><path d="m16 16 4.500 4.500"/>', retour: '<path d="M20 12H4m7-7-7 7 7 7"/>', suite: '<path d="m9 5 7 7-7 7"/>', fermer: '<path d="M5 5l14 14M19 5 5 19"/>',
  cible: '<circle cx="12" cy="12" r="6"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/>', position: '<path d="M21 3 3 10.500l7.500 3L13.500 21Z"/>', couches: '<path d="m12 3 9 5-9 5-9-5Z"/><path d="m3 12.500 9 5 9-5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', moins: '<path d="M5 12h14"/>', telecharger: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>', alerte: '<path d="M12 4 2.500 20h19ZM12 10v4.500M12 17.200v.3"/>', valide: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  lien: '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700L12 17"/>', photo: '<path d="M4 7h4l1.500-2.500h5L16 7h4v12H4Z"/><circle cx="12" cy="13" r="3.500"/>', crayon: '<path d="M4 20l1-4L16 5l3 3L8 19Z"/>', poubelle: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>', envoyer: '<path d="M12 21V8m-5 5 5-5 5 5M4 4h16"/>',
};
export const icone = n => new Brut(`<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`);
export const montagne = new Brut('<svg viewBox="0 0 48 32" aria-hidden="true"><path fill="currentColor" d="M1 30 17 5l7 10 5-7 18 22Z"/><path fill="#fff" opacity=".9" d="m17 5 5 7.300-3 2.200-2.500-2-2.700 2.600L12 13Z"/></svg>');
export const balisage = new Brut('<span class="balisage" aria-hidden="true"></span>');

export const nb = (v, d = 0) => v == null ? '–' : v.toLocaleString('fr-FR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const km = m => m == null ? '–' : `${nb(m / 1000, m < 100000 ? 1 : 0)} km`;
export const metres = m => m == null ? '–' : `${nb(m)} m`;
export const duree = s => { if (s == null) return '–'; const m = Math.round(s / 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
export const date = d => d ? new Date(d.length === 10 ? d + 'T12:00:00' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }) : 'Date non renseignée';
export const simplifier = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const urlSure = u => /^https?:\/\//.test(u ?? '') ? u : '#';

let tm; export function message(t, erreur = false) { const m = $('#message'); m.textContent = t; m.className = 'visible' + (erreur ? ' erreur' : ''); clearTimeout(tm); tm = setTimeout(() => { m.className = ''; }, erreur ? 7000 : 3500); }
export function dialogue(contenu, { large = false } = {}) {
  const d = $('#dialogue'); if (d.open) d.close(); d.className = large ? 'large' : ''; poser(d, contenu);
  d.onclick = e => { if (e.target.closest('[data-fermer]')) d.close(); }; d.showModal(); return d;
}
// Question oui / non. Renvoie une promesse.
export const demander = (titre, texte, oui, { danger = false } = {}) => new Promise(r => {
  const d = dialogue(h`<h2>${titre}</h2>${[].concat(texte).map(t => h`<p>${t}</p>`)}<div class="actions"><button class="btn secondaire" data-fermer>Annuler</button><button class="btn ${danger ? 'danger' : ''}" id="dlg-oui">${oui}</button></div>`);
  let ok = false; $('#dlg-oui', d).onclick = () => { ok = true; d.close(); }; const fin = () => { if (d.open) return; d.removeEventListener('close', fin); r(ok); }; d.addEventListener('close', fin);
});

export const ACTIVITES = {
  rando: ['Randonnée', 'Rando et ski'], ski: ['Ski de rando', 'Rando et ski'], trail: ['Trail', 'Trail et course'], course: ['Course', 'Trail et course'], vtt: ['VTT', 'VTT et vélo'], velo: ['Vélo', 'VTT et vélo'],
};
export const GROUPES = [...new Set(Object.values(ACTIVITES).map(a => a[1]))];
