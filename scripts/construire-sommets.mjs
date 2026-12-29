// Construit data/sommets.json et la partie « sommets » de A-VERIFIER.md.
// Sources : liste Buyse 1993 (UIAA) pour noms, catégories et altitudes ; OpenStreetMap pour les positions ;
// limites administratives OpenStreetMap ; relief Mapterhorn pour le contrôle.
import fs from 'node:fs';
const R = new URL('../', import.meta.url);
const src = JSON.parse(fs.readFileSync(new URL('scripts/sources/appariement-osm.json', R)));
const MASSIFS = [null, 'Balaïtous - Enfer - Argualas', 'Vignemale', 'Mont-Perdu', 'La Munia', 'Néouvielle - Pic Long', 'Batoua - Batchimale',
  'Posets - Eriste', 'Clarabide - Perdiguère - Boum', 'Maladeta - Aneto', 'Besiberris', 'Estats - Montcalm'];
// Nom affiché : forme française usuelle quand elle existe, sinon nom de la liste.
const NOMS = {
  p001: 'Balaïtous', s03: 'Aiguille Cadier', p002: 'Pic de la Frondella', s05: 'Frondella centrale', p003: 'Frondella sud-ouest', s04: 'Frondella nord',
  p005: "Pic d'Enfer occidental", p006: "Pic d'Enfer central", p007: "Pic d'Enfer oriental", p008: "Pic d'Arnales", s06: 'Aiguille de Pondiellos',
  s07: "Antécime nord d'Algas", p010: "Pic d'Algas", p011: "Pic d'Argualas", p012: 'Vignemale (Pique Longue)',
  s08: 'Aiguille inférieure du Clot de la Hount', s09: 'Aiguille supérieure du Clot de la Hount', p014: 'Pic de Cerbillona', s10: 'Aiguille sud-ouest de Cerbillona',
  p015: 'Pic Central (Vignemale)', p017: 'Grand Pic de Tapou', p018: 'Pic du Milieu (Tapou)', p020: 'Pointe Chausenque', p021: 'Petit Vignemale',
  p022: 'Gabiétou occidental', p023: 'Gabiétou oriental', p024: 'Pic du Taillon', p025: 'Casque du Marboré', p026: 'Tour du Marboré',
  p029: 'Pic Brulle (Cascade centrale)', s14: 'Piton sud-ouest du Cylindre', s16: 'Punta de las Escaleras', p036: "Soum de Ramond (Pic d'Añisclo)", s17: "Épaule d'Esparets",
  p037: 'Pic Baudrimont nord-ouest', p038: 'Pic Baudrimont sud-est', p040: 'Pic Heid', p041: 'Pic de Troumouse', p042: 'Pic de Serre Mourène', p043: 'Pic de la Munia',
  p046: 'Pic Ramougn', p047: 'Pic des Trois Conseillers', s19: 'Pointe Reboul-Vidal', p049: 'Pale Crabounouse', p050: 'Pic de Bugarret', p051: "Dent d'Estibère Male",
  s20: 'Aiguille Tourrat', s21: 'Pic Maubic', p053: 'Pic Badet', p054: 'Pic Maou', p055: 'Pic de Campbieil', p056: "Pic d'Estaragne", p057: 'Pic de Lustou',
  s23: 'Culfreda nord-est', s24: 'Culfreda central', p058: 'Pic de Batoua (Culfreda)', p059: 'Pic du Port de la Pez', p060: 'Pic de la Pez', p061: "Pic de l'Abeillé",
  p062: 'Pic Marcos Feliu', s25: 'Petit Batchimale', p064: 'Grand Batchimale (Pic Schrader)', p067: 'Pic des Jumeaux Ravier', p068: 'Posets',
  s27: 'Pic inférieur de la Paúl', p069: 'Pic de la Paúl', p073: "Pic d'Espadas", p074: 'Pic de Pavots', p075: 'Pic de la Forqueta', s31: 'Pointe sud-est de la Forqueta',
  p076: "Pic d'Eriste nord (Beraldi)", p077: "Grand Pic d'Eriste", p078: "Pic d'Eriste sud", s32: 'Pic occidental de Clarabide', p079: 'Pic de Clarabide', s33: 'Pic oriental de Clarabide',
  p081: 'Pic Saint-Saud', p082: 'Pic Camboué', p084: "Pic du Port d'Oô (Jean Arlaud)", p085: 'Pic Belloc', s36: 'Pointe Belloc centrale', s37: 'Pointe Belloc sud',
  p086: 'Pic des Spijeoles', p087: 'Pic Gourdon', s38: 'Pic Audoubert', s39: 'Cap du Seil de la Baque occidental', s40: 'Cap du Seil de la Baque oriental',
  s41: "Petit Pic du Portillon d'Oô", p089: "Pic du Portillon d'Oô", s42: 'Hito occidental du Perdiguère', p090: 'Pic Perdiguère', s43: 'Hito oriental du Perdiguère',
  p091: 'Grand Quayrat', p092: 'Pic Lézat', s45: 'Aiguille centrale nord-ouest de Lézat', s46: 'Aiguille centrale sud-est de Lézat', s49: 'Pointe Mamy',
  p093: 'Pic occidental des Crabioules', p094: 'Pic oriental des Crabioules', s50: 'Aiguille de Litérole', s51: 'Tuca de Lliterola', s54: 'Pic Rabadá', s55: 'Pic Navarro',
  s56: "Gendarme d'Alba", p099: "Pic d'Alba", p100: "Dent d'Alba", p103: 'Pic Le Bondidier', s59: 'Pic du Col de la Rimaya', p105: 'Pic de la Maladeta', s60: 'Pic Abadías', p106: 'Pic Maudit',
  s61: 'Gendarme Schmidt-Endell', s63: 'Aiguille de Cregüeña', s64: 'Aiguille Juncadella', p107: "Pic d'Aragüells", s65: 'Tuca du Col de Coronas', p111: 'Aneto',
  s69: 'Aiguille Franqueville', s70: 'Aiguille Tchihatcheff', s71: 'Aiguille Argarot', p112: "Épaule de l'Aneto", s72: 'Pointe de la Brèche des Tempêtes',
  s74: 'Tour de Salenques', s75: 'Premier ressaut de Salenques', s76: 'Second ressaut de Salenques', s77: 'Pointe de la Brèche Russell', p115: 'Pic Russell',
  s78: 'Antécime sud-est du Russell', s79: 'Aiguille sud du Russell', s80: 'Pointe orientale du Russell', s81: 'Aiguille sud-ouest du Russell',
  p117: 'Pic de Vallibierna', p118: 'Tuc de Molières (Mulleres)', p119: 'Besiberri nord', p120: 'Besiberri del Mig nord (Simó)', p121: 'Besiberri del Mig sud (Jolis)',
  p122: 'Besiberri sud', p124: 'Pointe Célestin Passet', p126: 'Pic de Sotllo (Port de Sullo)', p127: 'Pic du Montcalm', p128: 'Pic Verdaguer', s82: 'Pointe Gabarró', s83: 'Rodó de Canalbona',
};
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const lieu = l => ({ departement: l.map(x => x.nom).join(' / '), departements: l.map(x => x.nom), pays: [...new Set(l.map(x => x.pays))] });
const osmUrl = id => `https://www.openstreetmap.org/node/${id}`;
const out = [];
for (const s of src.sommets) {
  const nom = NOMS[s.cle] || s.nomFrOsm || s.nomListe;
  out.push({ id: slug(nom), nom, altitude: s.altitudeListe, latitude: s.lat, longitude: s.lon, ...lieu(s.lieux), massif: MASSIFS[s.zone],
    categorie: s.categorie, reference: `${s.categorie} ${s.cle.slice(1).padStart(3, '0')}`, altitudeCarte: s.altitudeOsm,
    autresNoms: [...new Set([s.nomListe, s.synonyme, ...s.autres].filter(n => n && n !== nom))],
    source: { altitude: 'Liste UIAA (Buyse, Los tresmiles del Pirineo, 3e éd., 1993)', position: osmUrl(s.osm) }, wikidata: s.wikidata });
}
for (const s of src.emblematiques) out.push({ id: slug(s.nom), nom: s.nom, altitude: s.nom === 'Canigou' ? 2784 : s.altitudeOsm, latitude: s.lat, longitude: s.lon, ...lieu(s.lieux),
  massif: s.massif, categorie: 'emblématique', reference: null, altitudeCarte: s.altitudeOsm, autresNoms: s.autres.filter(n => n !== s.nom),
  source: { altitude: osmUrl(s.osm), position: osmUrl(s.osm) }, wikidata: s.wikidata });

const n = c => out.filter(s => s.categorie === c).length;
const total = [n('principal'), n('secondaire'), n('emblématique')];
const ids = new Set(out.map(s => s.id));
if (total.join() !== '129,83,9' || ids.size !== 221) { console.error('Contrôle échoué', total, ids.size); process.exit(1); }
if (out.some(s => !s.departement)) { console.error('Sans département :', out.filter(s => !s.departement).map(s => s.nom)); process.exit(1); }
fs.writeFileSync(new URL('data/sommets.json', R), JSON.stringify(out, null, 1));

const ecartAlt = src.sommets.map((s, i) => ({ s, o: out[i] })).filter(({ s }) => s.altitudeOsm != null && Math.abs(s.altitudeOsm - s.altitudeListe) > 8);
const ecartMnt = src.sommets.map((s, i) => ({ s, o: out[i] })).filter(({ s }) => s.altitudeOsm != null && Math.abs(s.relief - s.altitudeOsm) > 15);
const sous = src.sommets.map((s, i) => ({ s, o: out[i] })).filter(({ s }) => s.altitudeOsm != null && s.altitudeOsm < 3000);
const md = `<!-- sommets:début (généré par scripts/construire-sommets.mjs) -->
## Sommets
Total contrôlé : 129 principaux + 83 secondaires + 9 emblématiques = 221.

Altitude affichée = celle de la liste UIAA (Buyse 1993). La fiche indique aussi l'altitude actuelle d'OpenStreetMap quand elle diffère.

**Numéros corrigés dans le document source** (doublons d'impression) : Pic Audoubert = secondaire 38 (imprimé 54) ; Pic Le Bondidier = principal 103 (imprimé 104).

**Position à confirmer**
- Diente Royo : la liste donne 3010 m, OpenStreetMap place ce nom sur un point à 2943 m.
- Besiberri del Mig nord (Simó) : point sans nom dans OpenStreetMap, choisi par sa place sur la crête et son altitude (2996 m).
- Petit Batchimale : OpenStreetMap nomme « Pequeño Bachimala » le point que je donne au Pic Marcos Feliu ; j'ai suivi l'ordre de la liste.

**Altitude de la liste et altitude actuelle différentes de plus de 8 m**
${ecartAlt.map(({ s, o }) => `- ${o.nom} : liste ${s.altitudeListe} m, OpenStreetMap ${s.altitudeOsm} m`).join('\n')}

**Sous 3000 m d'après OpenStreetMap, gardés car dans la liste UIAA**
${sous.map(({ s, o }) => `- ${o.nom} : ${s.altitudeOsm} m`).join('\n')}

**Relief trop lissé pour confirmer la position (pointes et aiguilles)**
${ecartMnt.map(({ s, o }) => `- ${o.nom}`).join('\n')}
<!-- sommets:fin -->`;
const f = new URL('A-VERIFIER.md', R);
let t = fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : '# À vérifier\n\nCe qui manque ou reste à confirmer. Rien n\'a été inventé.\n\n<!-- sommets:début -->\n<!-- sommets:fin -->\n';
t = t.replace(/<!-- sommets:début[\s\S]*sommets:fin -->/, () => md);
fs.writeFileSync(f, t);
console.log('OK', total, 'écarts altitude', ecartAlt.length, 'relief', ecartMnt.length);
