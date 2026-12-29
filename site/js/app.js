import { dessinerCardio, animerCardio, morceaux } from './cardio.js';
import { etat, charger, chargerTrace, chargerCardio, sortiesDe, parcoursDe, photosDe, favoris } from './donnees.js';
import { creerCarte, selectionner, afficherTrace, pointer, suivre, recentrer, filtrer, basculerRelief, enRelief } from './carte.js';
import { h, $, $$, poser, icone, montagne, nb, km, metres, duree, date, simplifier, urlSure, message, dialogue, demander, ACTIVITES, GROUPES } from './ui.js';
import { dessinerProfil, animerProfil } from './profil-alti.js';
import { creerLecteur } from './lecteur.js';
import { ongletMeteo, cadreCartes, boutonHeatmap, blocBalisage, blocMeteo, meteoCourte, mentionMeteo } from './services.js';

// L'outil PC ajoute ses boutons grâce à ces points d'accroche. Sur le site publié, ils restent vides.
export const crochets = { fiche: null, recap: null, sortie: null, profil: null, accueil: null, cardio: null, cardioPied: null };
const panneau = $('#panneau'); let rendu = 0;
const CRETE = h`<svg class="crete" viewBox="0 0 400 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 24V13l26-5 22 6 30-10 24 9 28-7 22 8 34-13 26 10 30-6 24 9 32-12 28 11 26-7 26 8 22-5v13Z"/></svg>`;
const total = () => etat.sommets.length, nbValides = f => [...etat.valides].filter(i => !f || f(etat.parId.get(i))).length;
const pc = (a, b) => b ? Math.round(a / b * 1000) / 10 : 0;
const petitTexte = s => `${metres(s.altitude)} · ${s.departement}`;

/* ---------- Navigation ---------- */
const ONGLETS = [['carte', 'Carte', 'carte'], ['recap', 'Récap', 'recap'], ['favoris', 'Favoris', 'coeur'], ['profil', 'Profil', 'profil']];
poser($('#nav'), ONGLETS.map(([k, n, i]) => h`<a href="#/${k}" data-n="${k}">${icone(i)}<span>${n}</span></a>`));
poser($('#btn-recherche'), icone('loupe'));
const lireRoute = () => location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
export const aller = r => { if (location.hash === '#/' + r) router(); else location.hash = '#/' + r; };
let precedente = 'carte';
export async function router() {
  const [vue = 'carte', id, onglet] = lireRoute(), n = ++rendu, encore = () => n === rendu;
  const nom = ['recap', 'favoris', 'profil', 'sommet', 'sortie'].includes(vue) ? vue : 'carte';
  const fiche = nom === 'sommet' || nom === 'sortie'; if (!fiche) precedente = nom;
  document.body.className = `vue-${fiche ? 'fiche' : nom === 'carte' ? 'carte' : 'page'} ecran-${nom}`; $('#btn-recherche').setAttribute('aria-expanded', false);
  $$('#nav a').forEach(a => { const actif = a.dataset.n === (fiche ? precedente : nom); a.classList.toggle('actif', actif); if (actif) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  $('#fiche-titre').hidden = !fiche; panneau.scrollTop = 0; majCompteur();
  if (!fiche) { selectionner(null); afficherTrace(null); if (enRelief()) basculerRelief(false, { cadrer: false }); }
  await ({ carte: vueCarte, recap: vueRecap, favoris: vueFavoris, profil: vueProfil, sommet: () => vueSommet(id, onglet, encore), sortie: () => vueSortie(id, encore) })[nom]();
}
function majCompteur() { const v = nbValides(); $('.compteur').textContent = `${v} / ${total()}`; $('#entete .barre i').style.width = v ? `max(6px, ${pc(v, total())}%)` : '0'; }

/* ---------- Carte et recherche ---------- */
let filtre = '', cherche = '';
const ligneSommet = s => h`<a class="ligne-sommet" href="#/sommet/${s.id}"><span class="pastille ${etat.valides.has(s.id) ? 'faite' : ''}">${etat.valides.has(s.id) ? '★' : '☆'}</span><span class="txt"><b>${s.nom}</b><small>${petitTexte(s)}</small></span>${icone('suite')}</a>`;
function vueCarte() {
  const deps = [...new Set(etat.sommets.flatMap(s => s.departements))].sort((a, b) => a.localeCompare(b, 'fr')), v = nbValides();
  poser(panneau, h`<section class="recherche"><header class="titre-pc"><div class="marque">${montagne}</div><h1>Les 3000 des Pyrénées</h1><div class="progres"><div class="barre"><i style="width:${pc(v, total())}%"></i></div><b>${v} / ${total()}</b></div></header>
    <div class="outils-recherche"><button class="fermer-recherche rond" aria-label="Fermer la recherche">${icone('retour')}</button><label class="champ">${icone('loupe')}<input type="search" id="q" placeholder="Chercher un sommet" autocomplete="off" aria-label="Chercher un sommet" value="${cherche}"></label>
    <label class="champ"><select id="dep" aria-label="Filtrer par département ou province"><option value="">Tous les départements</option>${deps.map(d => h`<option ${d === filtre ? h`selected` : ''}>${d}</option>`)}</select></label></div>
    <div id="accroche-accueil"></div><p class="nb-resultats" aria-live="polite"></p><div class="liste" id="resultats"></div></section>`);
  const maj = () => {
    const mots = simplifier(cherche).split(' ').filter(Boolean);
    const l = etat.sommets.filter(s => (!filtre || s.departements.includes(filtre)) && mots.every(m => simplifier([s.nom, ...s.autresNoms].join(' ')).includes(m))).sort((a, b) => b.altitude - a.altitude);
    $('.nb-resultats').textContent = l.length ? `${l.length} sommet${l.length > 1 ? 's' : ''}` : 'Aucun sommet trouvé.'; poser($('#resultats'), l.map(ligneSommet));
  };
  $('#q').oninput = e => { cherche = e.target.value; maj(); }; $('#dep').onchange = e => { filtre = e.target.value; maj(); filtrer(filtre); if (!filtre) recentrer(); };
  $('.fermer-recherche').onclick = () => { document.body.classList.remove('recherche-ouverte'); $('#btn-recherche').setAttribute('aria-expanded', false); };
  crochets.accueil?.($('#accroche-accueil')); maj();
}
$('#btn-recherche').onclick = () => { document.body.classList.add('recherche-ouverte'); $('#btn-recherche').setAttribute('aria-expanded', true); $('#q')?.focus(); };

/* ---------- Fiche sommet ---------- */
const chiffres = l => h`<dl class="chiffres">${l.map(([v, t]) => h`<div><dd>${v}</dd><dt>${t}</dt></div>`)}</dl>`;
const credit = p => p.libre ? h`<span class="credit">Photo : ${p.auteur} · <a href="${urlSure(p.licenceUrl)}" target="_blank" rel="noopener">${p.licence}</a> · <a href="${urlSure(p.page)}" target="_blank" rel="noopener">Wikimedia Commons</a></span>` : p.legende ? h`<span class="credit">${p.legende}</span>` : '';
const ouvrirPhoto = (photos, i) => { const p = photos[i]; const d = dialogue(h`<button class="rond fermer" data-fermer aria-label="Fermer">${icone('fermer')}</button><img src="${p.grande}" alt="${p.legende || 'Photo ' + (i + 1)}"><div class="bas-photo">${credit(p)}${p.date ? h`<small>${date(p.date)}</small>` : ''}${photos.length > 1 ? h`<span class="suiv"><button class="rond" data-d="-1" aria-label="Photo précédente">${icone('retour')}</button><button class="rond" data-d="1" aria-label="Photo suivante">${icone('suite')}</button></span>` : ''}</div>`, { large: true }); $$('[data-d]', d).forEach(b => { b.onclick = () => ouvrirPhoto(photos, (i + +b.dataset.d + photos.length) % photos.length); }); };
const galerie = photos => photos.length ? h`<div class="galerie">${photos.map((p, i) => h`<figure><button data-photo="${i}" aria-label="Agrandir la photo ${i + 1}"><img src="${p.petite}" loading="lazy" alt="${p.legende || ''}"></button>${p.libre ? h`<figcaption>${credit(p)}</figcaption>` : ''}</figure>`)}</div>` : h`<p class="vide">Photo à venir.</p>`;
const NOMS_ALERTE = { escalade: 'Escalade', rappel: 'Rappel', neige: 'Neige', glacier: 'Glacier', crete: 'Crête exposée', duree: 'Longue journée', difficulte: 'Difficulté', acces: 'Accès' };
const ACCES = { libre: 'Route ouverte aux voitures d’après OpenStreetMap', verifier: 'Accès à vérifier', reglemente: 'Route réglementée' }, accesDe = p => p.acces ?? { statut: 'verifier', notes: [] };
const nomAcces = a => a.moi && a.statut === 'libre' ? 'Accès contrôlé par moi' : ACCES[a.statut];
const blocAcces = p => { const a = accesDe(p); return h`<section class="acces ${a.statut}"><h2>Accès en voiture</h2><p class="parking"><b>${a.parking ?? p.depart ?? 'Parking à préciser'}</b><span>${[a.altitude != null ? `${metres(a.altitude)} d’altitude` : 'Altitude à venir', a.parking && a.route ? `route ${a.route}` : null].filter(Boolean).join(' · ')}</span></p>
  <p class="etat">${icone(a.statut === 'libre' ? 'valide' : 'alerte')}<b>${nomAcces(a)}</b></p>${(a.notes ?? []).map(n => h`<p>${n}</p>`)}${a.lat != null ? h`<a class="btn secondaire" id="itineraire" href="https://www.google.com/maps/dir/?api=1&amp;destination=${a.lat},${a.lon}&amp;travelmode=driving" target="_blank" rel="noopener noreferrer">${icone('position')} Itinéraire vers le parking</a>` : ''}
  <p class="sources">${(a.sources ?? []).length ? h`Règles relevées fin 2026 : ${a.sources.map((u, i) => h`${i ? ', ' : ''}<a href="${urlSure(u)}" target="_blank" rel="noopener">${new URL(u).hostname.replace('www.', '')}</a>`)}. ` : ''}Neige, travaux et dates changent : contrôle la route avant de partir.</p></section>`; };
const blocAlertes = p => { const a = [...(p.alertes ?? [])]; if (p.stats.duree >= etat.reglages.alerteHeures * 3600) a.push({ type: 'duree', texte: `environ ${duree(p.stats.duree)} de marche` }); if (!p.difficulte?.texte) a.push({ type: 'difficulte', texte: 'Difficulté non renseignée' }); const ac = accesDe(p); if (ac.statut !== 'libre') a.push({ type: 'acces', texte: `${ACCES[ac.statut]} : voir « Accès en voiture »` });
  return h`<ul class="alertes">${p.statut !== 'validé' ? h`<li class="verif">${icone('alerte')}<span><b>À vérifier</b> Ce parcours n’a pas encore été validé.</span></li>` : ''}${a.map(x => h`<li class="${x.type === 'escalade' || x.type === 'rappel' ? 'fort' : ''}">${icone('alerte')}<span><b>${NOMS_ALERTE[x.type] ?? x.type}</b> ${x.texte}${x.km != null ? ` (vers le km ${nb(x.km, 1)})` : ''}</span></li>`)}</ul>`; };
const reperes = p => (p.alertes ?? []).filter(a => a.km != null).map(a => ({ m: a.km * 1000, type: a.type, texte: `${NOMS_ALERTE[a.type]} : ${a.texte}` }));
const nomFichier = s => simplifier(s).replace(/ /g, '-') + '.gpx';
async function telecharger(x, nom) {
  const forts = (x.alertes ?? []).filter(a => a.type === 'escalade' || a.type === 'rappel');
  if (x.sommet && (forts.length || x.statut !== 'validé' || accesDe(x).statut !== 'libre') && !await demander('Avant de partir', [...(x.statut !== 'validé' ? ['Ce parcours est « à vérifier » : contrôle-le sur une carte à jour.'] : []), ...forts.map(a => `${NOMS_ALERTE[a.type]} : ${a.texte}`), ...(x.difficulte?.texte ? [] : ['Difficulté non renseignée.']), ...(accesDe(x).statut !== 'libre' || accesDe(x).notes?.length ? [`${nomAcces(accesDe(x))}. ${(accesDe(x).notes ?? []).join(' ')}`] : [])], 'Télécharger')) return;
  const a = document.createElement('a'); a.href = `data/gpx/${x.id}.gpx`; a.download = nomFichier(nom); document.body.append(a); a.click(); a.remove();
}
function enTeteFiche({ titre, sous, vignette, fav, retour }) {
  poser($('#fiche-titre'), h`<div class="panneau-dir">${vignette ? h`<button class="vignette" aria-label="Voir les photos"><img src="${vignette}" alt=""></button>` : ''}<div><h1>${titre}</h1><p>${sous}</p></div></div>
    <button class="rond btn-retour" aria-label="Retour">${icone('retour')}</button>${fav != null ? h`<button class="rond btn-favori ${fav ? 'oui' : ''}" aria-label="Favori" aria-pressed="${fav}">${icone('coeur')}</button>` : ''}`);
  $('.btn-retour').onclick = () => aller(retour);
}
let choixTrace = {};
async function vueSommet(id, onglet = 'profil', encore) {
  const s = etat.parId.get(id); if (!s) { message('Sommet introuvable.', true); return aller('carte'); }
  const photos = photosDe(id), sorties = sortiesDe(id), parcours = parcoursDe(id);
  const choix = [...sorties.map(x => ({ x, nom: `Ma sortie`, detail: date(x.date) })), ...parcours.map(x => ({ x, nom: ACTIVITES[x.activite][0], detail: x.nom }))].filter(c => c.x.stats);
  const c = choix.find(k => k.x.id === choixTrace[id]) ?? choix[0], x = c?.x, st = x?.stats;
  enTeteFiche({ titre: s.nom, sous: petitTexte(s), vignette: photos[0]?.petite, fav: favoris.a(id), retour: precedente });
  $('.btn-favori').onclick = e => { const o = favoris.basculer(id), b = e.currentTarget; b.classList.toggle('oui', o); b.setAttribute('aria-pressed', o); message(o ? 'Ajouté aux favoris' : 'Retiré des favoris'); };
  $('.vignette')?.addEventListener('click', () => aller(`sommet/${id}/photos`));
  const vide = etat.recherches[id]?.resultat === 'aucun' ? 'Pas de parcours à la journée trouvé' : 'Parcours à venir';
  const val = etat.validations[id], faite = etat.valides.has(id);
  poser(panneau, h`${CRETE}<section class="fiche"><div class="onglets" role="tablist">${[['profil', 'Profil'], ['meteo', 'Météo'], ['infos', 'Infos'], ['photos', 'Photos']].map(([k, n]) => h`<a role="tab" aria-selected="${k === onglet}" href="#/sommet/${id}/${k}">${n}</a>`)}</div>
   ${faite ? h`<p class="etat-valide">${icone('valide')} Sommet validé${sorties[0]?.date ? ` le ${date(sorties[0].date)}` : val?.date ? ` le ${date(val.date)}` : ''}</p>` : ''}<div id="accroche"></div>
   <div class="corps">${onglet === 'infos' ? h`${photos[0] ? h`<figure class="grande-photo"><img src="${photos[0].grande}" alt="${s.nom}"><figcaption>${credit(photos[0])}</figcaption></figure>` : h`<p class="vide">Photo à venir.</p>`}
      <dl class="infos">${[['Altitude', metres(s.altitude)], s.altitudeCarte && Math.abs(s.altitudeCarte - s.altitude) > 1 ? ['Altitude sur la carte actuelle', metres(s.altitudeCarte)] : null, ['Massif', s.massif], [s.pays.length > 1 ? 'Département / province' : s.pays[0] === 'France' ? 'Département' : 'Province', s.departement], ['Pays', s.pays.join(' / ')], ['Catégorie', { principal: 'Sommet principal (UIAA)', secondaire: 'Sommet secondaire (UIAA)', emblématique: 'Emblématique' }[s.categorie]], ['Coordonnées', `${nb(s.latitude, 5)} ; ${nb(s.longitude, 5)}`], s.autresNoms.length ? ['Autres noms', s.autresNoms.join(', ')] : null].filter(Boolean).map(([a, b]) => h`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl>
      <p class="sources">Sources : <a href="${urlSure(s.source.position)}" target="_blank" rel="noopener">position OpenStreetMap</a>${/^http/.test(s.source.altitude) ? '' : ` ; altitude ${s.source.altitude}`}.</p>`
    : onglet === 'meteo' ? ongletMeteo(s) : onglet === 'photos' ? galerie(photos)
    : x ? h`${choix.length > 1 ? h`<label class="champ choix-trace"><select id="choix-trace" aria-label="Choisir la trace">${choix.map(k => h`<option value="${k.x.id}" ${k === c ? h`selected` : ''}>${k.nom} · ${k.detail}</option>`)}</select></label>` : h`<h2 class="nom-trace">${x.nom}</h2>`}
      ${x.sommet ? blocAlertes(x) : ''}<div id="profil"><p class="vide">Chargement du profil…</p></div>${chiffres([[duree(st.duree ?? st.dureeTotale), x.sommet && st.dureeEstimee ? 'Durée estimée' : 'Durée'], [st.dplus == null ? '–' : '+' + metres(st.dplus), 'Dénivelé'], [km(st.distance), 'Distance']])}
      <button class="btn" id="dl">${icone('telecharger')} Télécharger le GPX</button>
      ${x.sommet ? h`${blocBalisage(x)}${blocAcces(x)}<dl class="infos">${[['Type', x.type === 'boucle' ? 'Boucle' : x.type === 'aller-retour' ? 'Aller-retour' : 'Traversée'], ['Difficulté', x.difficulte?.texte ?? 'Non renseignée'], ['Altitude maximale', metres(st.altMax)], ['Remarque', x.remarque]].filter(l => l[1]).map(([a, b]) => h`<div><dt>${a}</dt><dd>${b}</dd></div>`)}</dl><p class="sources">Source : ${x.source?.url ? h`<a href="${urlSure(x.source.url)}" target="_blank" rel="noopener">${x.source.nom}</a>` : x.source?.nom ?? 'non renseignée'}${x.source?.licence ? ` (${x.source.licence})` : ''}. ${st.dureeEstimee ? `Durée estimée sur la base de ${nb(etat.reglages.vitesse)} km/h plus ${nb(etat.reglages.montee)} m de montée par heure, sans les pauses.` : ''}</p>` : h`<a class="btn secondaire" href="#/sortie/${x.id}">Voir la sortie complète</a>`}`
    : h`<div class="a-venir">${montagne}<h2>${vide}</h2><p>${vide === 'Parcours à venir' ? 'Aucune trace réutilisable n’est enregistrée pour ce sommet.' : 'Aucun parcours trouvé ne tient dans 40 km et 13 h de marche depuis un parking accessible en voiture ordinaire.'}</p></div>`}${['infos', 'meteo', 'photos'].includes(onglet) ? '' : boutonHeatmap(s)}</div></section>`);
  $('#ouvrir-cartes') && ($('#ouvrir-cartes').onclick = () => poser($('#mb-cartes'), cadreCartes(s)));
  $('#dl') && ($('#dl').onclick = () => telecharger(x, `${s.nom} ${x.nom}`)); $('#choix-trace') && ($('#choix-trace').onchange = e => { choixTrace[id] = e.target.value; router(); });
  $$('[data-photo]').forEach(b => { b.onclick = () => ouvrirPhoto(photos, +b.dataset.photo); });
  crochets.fiche?.($('#accroche'), s, { x, router });
  await selectionner(s); if (!encore()) return;
  const cle = `${id}|${x?.id ?? ''}`, memeTrace = vueSommet.cle === cle && document.body.dataset.trace === cle; vueSommet.cle = cle;
  if (!x) { document.body.dataset.trace = cle; await afficherTrace(null); if (!memeTrace) recentrer(); return; }
  try { const t = await chargerTrace(x.id); if (!encore()) return; if (!memeTrace) { document.body.dataset.trace = cle; await afficherTrace(t); recentrer(); } if ($('#profil')) { poser($('#profil'), dessinerProfil(t, reperes(x))); animerProfil($('.profil'), t, pointer); } }
  catch (e) { console.warn(e); if (encore() && $('#profil')) poser($('#profil'), h`<p class="vide">Trace impossible à charger. Vérifie la connexion.</p>`); }
}

/* ---------- Sortie ---------- */
async function vueSortie(id, encore) {
  const s = etat.sorties.find(x => x.id === id); if (!s) { message('Sortie introuvable.', true); return aller('recap'); }
  const photos = s.photos.map(p => ({ ...p, grande: `data/photos/${p.id}.webp`, petite: `data/photos/${p.id}-m.webp` })), st = s.stats, sans = photos.filter(p => p.lat == null).length;
  // sur le PC, l'outil fournit le cardio privé ; sur le site publié, il n'existe que si l'option a été activée
  const prive = crochets.cardio && st ? await crochets.cardio(s).catch(e => { console.warn(e); return null; }) : null, c = prive ? prive.cardio : s.cardioPublic ? await chargerCardio(id).catch(() => null) : null; if (!encore()) return;
  enTeteFiche({ titre: s.nom, sous: `${ACTIVITES[s.activite][0]} · ${date(s.date)}`, retour: precedente === 'carte' ? 'recap' : precedente });
  poser(panneau, h`${CRETE}<section class="fiche"><div id="accroche"></div><div class="corps">${c ? dessinerCardio(c) : prive ? h`<p class="vide sans-fc">Fréquence cardiaque non enregistrée</p>` : ''}<div id="accroche-cardio"></div>${s.sommets.length ? h`<h2>Sommets atteints</h2><div class="liste">${s.sommets.map(i => ligneSommet(etat.parId.get(i)))}</div>` : ''}
    ${st ? h`${c ? '' : h`<div class="lecteur"></div><div id="profil"><p class="vide">Chargement du profil…</p></div>`}${chiffres([[duree(st.dureeTotale), 'Temps total'], [duree(st.dureeMouvement), 'En mouvement'], ...(c ? [] : [[km(st.distance), 'Distance'], [st.dplus == null ? '–' : '+' + metres(st.dplus), 'Montée']]), [st.dmoins == null ? '–' : '−' + metres(st.dmoins), 'Descente'], [metres(st.altMax), 'Altitude max']])}<button class="btn" id="dl">${icone('telecharger')} Télécharger le GPX</button>` : h`<p class="vide">Trace à venir.</p>`}
    ${blocMeteo(s.meteo)}<div id="accroche-meteo"></div>${s.recit ? h`<h2>Récit</h2><p class="recit">${s.recit}</p>` : ''}<h2>Photos</h2>${galerie(photos)}${sans && photos.length ? h`<p class="sources">${sans} photo${sans > 1 ? 's' : ''} sans position connue.</p>` : ''}</div></section>`);
  $('#dl') && ($('#dl').onclick = () => telecharger(s, `${s.nom} ${s.date?.slice(0, 10) ?? ''}`)); $$('[data-photo]').forEach(b => { b.onclick = () => ouvrirPhoto(photos, +b.dataset.photo); });
  crochets.sortie?.($('#accroche'), s, { router }); if (prive) crochets.cardioPied?.($('#accroche-cardio'), s, prive); document.body.dataset.trace = '';
  await selectionner(s.sommets.length ? etat.parId.get(s.sommets[0]) : null); if (!encore() || !st) return;
  try { const t = await chargerTrace(id); if (!encore()) return; await afficherTrace(t, photos, i => ouvrirPhoto(photos, i), c ? morceaux(c) : null); recentrer();
    let courbe, lecteur; const choisir = p => { pointer(p); if (p) lecteur?.placer(p[3]); }, libre = () => !lecteur?.enLecture();
    if (c) courbe = animerCardio($('.cardio'), c, choisir, libre); else { poser($('#profil'), dessinerProfil(t)); courbe = animerProfil($('.profil'), t, choisir, libre); }
    const z = $('.lecteur'); lecteur = z && creerLecteur(z, t, st.debut, { surPoint: pointer, surCourbe: q => courbe?.montrer(q[3]), suivre, avantLecture: () => { if (innerWidth < 900) panneau.scrollTo({ top: panneau.scrollTop + z.getBoundingClientRect().top - panneau.getBoundingClientRect().top - 30, behavior: 'smooth' }); } }); } catch (e) { console.warn(e); if (encore()) poser($('#profil') ?? $('#courbes'), h`<p class="vide">Trace impossible à charger. Vérifie la connexion.</p>`); }
}

/* ---------- Récap, favoris, profil ---------- */
let groupe = '';
function vueRecap() {
  const v = nbValides(), p = pc(v, total()), l = etat.sorties.filter(s => !groupe || ACTIVITES[s.activite][1] === groupe), som = k => l.reduce((a, s) => a + (s.stats?.[k] ?? 0), 0);
  poser(panneau, h`<section class="page recap"><header class="bandeau"><h1>Récap des sorties</h1>${CRETE}</header><div class="corps"><div class="anneau-ligne"><svg class="anneau" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="43"/><circle class="fait" cx="50" cy="50" r="43" pathLength="100" stroke-dasharray="${p} 100"/><path d="M24 66 42 38l8 11 6-7 20 24Z"/></svg><div><b class="gros">${v} / ${total()}</b><p>sommets validés · <strong>${nb(p, p && p < 10 ? 1 : 0)} %</strong></p></div></div>
    ${chiffres([[l.length ? km(som('distance')) : '– km', 'Distance'], [l.length ? metres(som('dplus')) : '– m', 'Dénivelé +'], [l.length || '–', l.length > 1 ? 'Sorties' : 'Sortie']])}
    <div id="accroche"></div><h2>Mes sorties</h2><div class="puces" role="group" aria-label="Filtrer par activité">${['', ...GROUPES].map(g => h`<button aria-pressed="${g === groupe}" data-g="${g}">${g || 'Toutes'}</button>`)}</div>
    <div class="liste">${l.map(s => h`<a class="ligne-sortie" href="#/sortie/${s.id}"><span class="txt"><b>${s.nom}</b><small>${date(s.date)}${s.stats ? ` · ${km(s.stats.distance)}${s.stats.dplus != null ? ` · +${metres(s.stats.dplus)}` : ''}` : ''}</small>${s.sommets.length ? h`<small class="orange">★ ${s.sommets.map(i => etat.parId.get(i)?.nom).join(', ')}</small>` : ''}${meteoCourte(s.meteo)}</span><em>${ACTIVITES[s.activite][0]}</em></a>`)}</div>${l.some(s => s.meteo) ? mentionMeteo : ''}${l.length ? '' : h`<p class="vide">Aucune sortie pour l’instant.</p>`}</div></section>`);
  $$('[data-g]').forEach(b => { b.onclick = () => { groupe = b.dataset.g; vueRecap(); }; }); crochets.recap?.($('#accroche'));
}
function vueFavoris() { const l = favoris.liste().map(i => etat.parId.get(i)).filter(Boolean); poser(panneau, h`<section class="page"><div class="corps"><h1>Favoris</h1><div class="liste">${l.map(ligneSommet)}</div>${l.length ? h`<p class="sources">Les favoris sont enregistrés sur cet appareil seulement.</p>` : h`<p class="vide">Aucun favori. Touche le cœur sur la fiche d’un sommet pour l’ajouter ici.</p>`}</div></section>`); }
function vueProfil() {
  const cat = s => s.categorie !== 'emblématique', e = etat.sommets.filter(s => !cat(s)).length, lig = (a, b) => h`<div class="ligne-profil"><b>${a}</b><span>${b}</span></div>`;
  poser(panneau, h`<section class="page"><div class="corps"><h1>Mon profil</h1><div class="liste">${lig('Sommets validés', `${nbValides()} / ${total()}`)}${lig('Dont 3000 m', `${nbValides(cat)} / ${total() - e}`)}${lig('Dont emblématiques', `${nbValides(s => !cat(s))} / ${e}`)}${lig('Sorties Garmin', 'dépôt manuel')}${lig('Lien famille', 'consultation seule')}</div>
    <button class="btn" id="copier">${icone('lien')} Copier le lien famille</button><div id="accroche"></div><h2>Sources</h2><p class="sources">Sommets : liste UIAA (J. Buyse, 1993) et © contributeurs <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> (ODbL). Cartes : IGN, IGN España, OpenTopoMap. Satellite : NASA (GIBS, ESDIS) et données Copernicus Sentinel. Météo : <a href="https://www.meteoblue.com" target="_blank" rel="noopener">meteoblue</a> et <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Relief : <a href="https://mapterhorn.com/attribution" target="_blank" rel="noopener">Mapterhorn</a>. Carte affichée avec MapLibre GL. Les parcours sont donnés à titre indicatif : vérifie toujours la météo, l’enneigement et une carte à jour.</p></div></section>`);
  $('#copier').onclick = async () => { const u = etat.reglages.lienFamille || (/^(localhost|127\.)/.test(location.hostname) ? null : location.href.split('#')[0]); if (!u) return message('Le lien existera après la première mise en ligne.'); try { await navigator.clipboard.writeText(u); message('Lien copié'); } catch { dialogue(h`<h2>Lien famille</h2><p class="lien-texte">${u}</p><div class="actions"><button class="btn" data-fermer>Fermer</button></div>`); } };
  crochets.profil?.($('#accroche'));
}

export async function recharger() { await charger(); await filtrer(); document.body.dataset.trace = ''; await router(); }
try { await charger(); creerCarte(id => aller(`sommet/${id}`)); addEventListener('hashchange', router); await router(); } catch (e) { console.error(e); poser(panneau, h`<section class="page"><div class="corps"><h1>Chargement impossible</h1><p>Vérifie ta connexion, puis recharge la page.</p></div></section>`); document.body.className = 'vue-page'; }
