# Les 3000 des Pyrénées : cahier des charges

## 1. But
Application web personnelle pour suivre les sommets à gravir et garder le récit des sorties.
Utilisateur : moi, sur PC et iPhone. Ma famille la consulte par un simple lien. Pas de mode hors ligne.

## 2. Sommets : 221 à faire
- 212 sommets de 3000 m (liste UIAA : 129 principaux + 83 secondaires).
- 9 emblématiques, comptés dans la progression : Canigou, Carlit, Puigmal, Mont Valier, Pic de Cagire,
  Pic du Midi de Bigorre, Pic du Midi d'Ossau, Pic d'Anie, Pic de Bugarach.
- Fichier data/sommets.json : nom, altitude, latitude, longitude, département ou province, massif,
  catégorie (principal, secondaire, emblématique), source. Construire depuis des sources vérifiables
  (OpenStreetMap, IGN, Wikipédia), contrôler le total 129 + 83 + 9, signaler les écarts.

## 3. Écrans (navigation : Carte, Récap, Favoris, Profil)
**Carte** : vraie carte topographique zoomable et déplaçable, un rond avec étoile par sommet
(blanc = à faire, orange = validé, contour vert = sélectionné), regroupement quand on dézoome,
recherche par nom, filtre par département. Compteur et barre de progression x / 221.
**Fiche et tracé** (au toucher d'un rond) : photo, nom, altitude, tracé, bascule 2D / 3D (relief réel),
profil altimétrique, distance, D+, durée, bouton « Télécharger le GPX », favori. Onglets Profil, Infos, Photos.
Toutes les valeurs viennent du GPX réel. Sans trace : « Trace à venir ».
**Récap** : distance et D+ cumulés, sommets validés / 221, liste de toutes les sorties
(trail et course, randonnée et ski de rando, VTT et vélo). Entraînements compris.
**Sortie** : tracé, chiffres, profil, photos placées à l'endroit de la prise de vue, cardio (voir 4 ter).
**Favoris** et **Profil** (copier le lien famille). Ajout et modification n'apparaissent que sur le PC.
**PC** : même style, carte en grand avec panneau latéral (pas une version iPhone étirée).

## 4. Déposer et valider une sortie (moi seul)
1. Je dépose le fichier exporté de Garmin Connect (GPX ; FIT si simple) puis les photos.
2. Sommet atteint si la trace passe à 50 m ou moins du point. Plusieurs sommets possibles par sortie.
3. Photos placées par leur position EXIF ; sinon par l'heure de prise de vue comparée à la trace
   (gérer le fuseau horaire et le format HEIC de l'iPhone).
4. Je vérifie l'aperçu puis je valide. Je peux ensuite corriger ou supprimer.
**Validation manuelle** : je peux aussi cocher un sommet déjà gravi, sans trace (date facultative, photos et GPX
à ajouter plus tard). Il compte dans la progression, mais pas dans la distance ni le D+ tant qu'il n'a pas de trace.
On part de zéro : pas d'import de l'historique Garmin.

Synchronisation Garmin automatique : version 2, ne pas la faire maintenant.

## 4 bis. Parcours de référence et contrôle des GPX
Chaque sommet a au plus un parcours de référence par activité (randonnée, trail, ski de rando) : nom, point de
départ, distance aller-retour (ou boucle), D+, durée, difficulté, source. Distinct de mes sorties réalisées.
Sans GPX : « Parcours à venir ».

**Recherche des parcours : à la journée uniquement, sans bivouac.**
- Maximum 40 km et 13 h de marche, aller-retour ou boucle ; les deux limites s'appliquent. Alerte dès 12 h.
- Claude Code cherche les parcours dans des sources réutilisables (OpenStreetMap, traces sous licence libre),
  en citant la source. Pas de tracé inventé ni de ligne droite entre deux points.
- **Départ en voiture** : chaque parcours proposé part d'un parking public accessible en voiture ordinaire par une
  route ouverte et revêtue. Jamais d'un refuge, d'un hôtel, d'un camping ou d'une piste. La trace, la distance, le D+, la durée
  et les limites de 40 km et 13 h sont calculés depuis ce parking.
- Contrôler chaque départ : fermeture saisonnière, horaires, péage, parking payant, navette. Route réglementée :
  reculer le départ au dernier parking libre d'accès ou, à défaut, le signaler avec la règle et sa source. Accès
  inconnu : « Accès à vérifier », jamais supposé ouvert. À difficulté égale, l'accès libre passe en premier.
- Afficher sur la fiche le nom du parking (« Parking sans nom » si OpenStreetMap n'en donne pas), son altitude, l'état
  de l'accès et un lien itinéraire. Rappeler l'accès à vérifier ou réglementé avant le téléchargement.
- Si aucun parcours ne respecte ces limites : « Pas de parcours à la journée trouvé ». Le sommet reste à faire.
- Un parcours trouvé est « à vérifier » tant que je ne l'ai pas validé.
- S'il existe plusieurs parcours à la journée pour un sommet, proposer en premier celui sans rappel et avec
  l'escalade la plus facile ; à difficulté égale, le plus court en durée. Un parcours dont la difficulté est
  inconnue n'est pas considéré comme le plus facile. Les autres restent consultables, avec leurs alertes.
- Alerte visible sur la fiche et avant le téléchargement : **escalade** (avec la cotation si la source la donne)
  et **rappel**, avec leur emplacement sur la trace et le profil s'il est connu.
- Crampons : j'en ai, ce n'est pas un motif d'exclusion. Indiquer quand même neige, glacier et crête exposée.
- Si la source ne renseigne pas la difficulté : « Difficulté non renseignée », jamais « sans difficulté ».
- Ces limites concernent les parcours proposés, pas mes sorties réalisées.

**Ajouter ou remplacer un GPX** (parcours ou sortie) :
1. Aperçu immédiat, avant enregistrement : carte, profil, distance, D+, D-, durée, altitude maximale.
2. Toutes ces valeurs sont recalculées à partir du fichier choisi, à chaque changement de fichier.
3. Contrôles affichés :
   - refus : fichier illisible, sans points, ou parcours de référence passant à plus de 50 m du sommet ;
   - alerte à confirmer : pas d'altitude, trou dans la trace, vitesse impossible, départ à plus de 20 km du sommet,
     distance ou D+ différant de plus de 30 % de la version précédente.
4. Boutons « Enregistrer » et « Annuler » : l'ancien GPX reste en place tant que je n'ai pas enregistré.
5. Après remplacement, fiche, profil, statistiques et validation du sommet sont recalculés.
   Si la nouvelle sortie ne passe plus par un sommet, me prévenir avant de retirer la validation.

**Durée** : pour une sortie, temps total et temps en mouvement du fichier. Pour un parcours sans horodatage,
estimation marquée « estimée » (base modifiable : 4 km/h et 300 m de D+ par heure). Je peux la corriger.

**Balisage** : pour chaque parcours, balisage réel d'après les itinéraires balisés d'OpenStreetMap, avec leurs couleurs
(GR blanc et rouge, GR de Pays jaune et rouge, PR jaune, balisages espagnols), dans l'ordre et par kilomètres.
Le reste est marqué « hors sentier balisé ou non renseigné ». Pas de drapeau décoratif à côté des titres.

**Origine et passages**, sur chaque parcours :
- **Origine du tracé** : camptocamp, calculé à partir d'OpenStreetMap, ma sortie Garmin ou fichier ajouté à la main, avec
  le lien vers la page d'origine et la licence.
- **Date de création du tracé** : celle donnée par la source (camptocamp : mise en ligne du tracé actuel). Tracé calculé par
  l'outil : « calculé le ». Inconnue : « non renseignée », jamais déduite.
- **Dernier passage signalé** : la plus récente entre ma dernière sortie sur ce parcours et la dernière sortie camptocamp
  liée à l'itinéraire, avec date, lien et provenance. Sinon « aucun passage connu ». Une modification d'OpenStreetMap n'est
  pas un passage. Ma sortie compte si elle valide le sommet et suit au moins 90 % du tracé à moins de 60 m.
- Date de mise à jour affichée. Si camptocamp ne répond pas, garder l'ancienne information et son ancienne date.

## 4 ter. Fréquence cardiaque d'une sortie
Visuel : ajout-cardio/maquette/sortie-cardio.png (chiffres inventés). Sur la page d'une sortie, de haut en bas :
1. FC moyenne, FC max, D+, distance.
2. Trace colorée par zone, avec légende. Zones de la montre si le fichier les donne, sinon % de la FC max :
   <60, 60-70, 70-80, 80-90, >90. FC max réglable par moi, jamais devinée ; sans elle, une seule couleur.
   Couleurs : #E99C65, #DD7534, #C25612, #8F3A0C, #5A2205.
3. Bascule « Selon la distance » / « Selon le D+ » : altitude au-dessus, FC en dessous, même axe horizontal,
   jamais deux échelles sur un graphique. D+ cumulé et lissé ; la descente reste dans la vue distance.
4. Curseur commun (km, D+, altitude, FC) avec le point sur la trace.
5. Tableau par tranche de 250 m de D+ : FC moyenne et FC max, mesures en montée seulement.
Source : FIT d'origine de préférence, ou GPX contenant la FC. Sans FC : « Fréquence cardiaque non enregistrée »,
rien d'estimé. Trous du capteur : courbe interrompue.
**Confidentialité** : par défaut, visible uniquement dans l'outil sur mon PC ; rien sur la FC n'est publié ni envoyé
dans le dépôt. Option « Publier le cardio » par sortie, désactivée par défaut, avec l'avertissement que le site est
public. Une fois activée, il apparaît aussi sur iPhone et pour toute personne qui consulte le site.
Si je remplace la trace d'une sortie, l'option revient à désactivée.

## 4 quater. Météo, satellite et lecture d'une sortie
- **Prévisions** : widget gratuit meteoblue, réglé sur les coordonnées et l'altitude du sommet, jamais par nom. Adresse
  du widget non modifiée et lien vers meteoblue toujours visible. Cartes animées chargées seulement à l'ouverture.
- **Météo d'une sortie** : Open-Meteo, aux heures de la sortie, au départ et au point le plus haut : température,
  ressenti, vent, rafales, pluie, neige, nuages. Toujours « estimation par modèle » avec la source. Seuls une position
  arrondie, l'altitude et la date sont envoyés. Sans réponse : « Météo à venir ».
- **Fonds satellite** : « Satellite d'hier » (NASA GIBS) et « Sentinel-2 récent » (Copernicus), avec la date de l'image,
  nuages visibles. En cas de refus : message avec la vraie raison, puis retour au fond normal. « Quota épuisé » seulement
  si le service le dit.
- **Sentinel-2 trop dézoomé** : le service refuse plus de 1 500 m par pixel (tuiles de zoom 7 au minimum, zoom de carte
  5,5). En dessous, aucune demande : le fond reste choisi, « Zoome pour voir Sentinel-2 » et le fond normal s'affichent.
- Aucun mot de passe dans le projet. L'identifiant d'instance Sentinel-2 est visible dans le site publié : me le rappeler
  avant chaque publication. Sans identifiant, ce fond n'apparaît pas.
- « Neige vue du ciel » ouvre Copernicus Browser ; « Voir la heatmap Strava » ouvre Strava. Rien n'est intégré.
- **Lecture** : le repère reste où je lève le doigt. Bouton Lecture avec pause et vitesse ; heure, kilomètre et altitude
  affichés ; carte et profil visibles ensemble sur iPhone.
- La politique de sécurité (CSP) n'autorise que les domaines nécessaires.

## 5. Publication et vie privée (GitHub Pages)
- J'ajoute, valide, modifie et supprime uniquement sur mon PC, puis je clique sur « Publier ».
- iPhone et famille : consultation seule par le lien. Aucun compte ni connexion sur le site.
- Le site et le dépôt sont PUBLICS : tout ce qui est publié peut être vu par n'importe qui. Me le rappeler
  avant la première mise en ligne. Pages non indexées par les moteurs de recherche (ce n'est pas une protection).
- Ne publier que des copies : photos réduites et sans métadonnées, GPX sans fréquence cardiaque ni données
  de l'appareil. Le cardio n'est publié que pour les sorties où j'ai activé l'option (4 ter) ; le GPX reste sans FC. Les fichiers d'origine restent sur mon PC, hors du dépôt.
- Traces affichées et téléchargées en entier (pas de masquage).

## 6. Style outdoor
Voir maquette/. Couleurs : Forêt #0B2E24, Alpage #5E7F66, Roche #D9C9A6, Aventure #F07F2F, Glacier #F4F6F8.
Polices Barlow et Barlow Condensed (titres en capitales). Courbes de niveau, crêtes découpées,
panneaux directionnels, balisage blanc et rouge. Grandes photos de montagne (Canigou par défaut).
Contraste lisible en plein soleil ; boutons d'au moins 44 px.

## 7. Photos et droits
Mes photos d'abord. Sinon photos sous licence libre (Wikimedia Commons), avec auteur et licence affichés,
après avoir vérifié qu'elles montrent le bon sommet. Ne pas copier d'images de Google ou d'autres sites
sans licence claire. Aucune trace tierce sans droit de réutilisation.
Les images de maquette/ servent au style uniquement : ne pas les réutiliser dans le site.

## 8. Technique
- Site statique publié sur GitHub Pages, sans base de données ni service payant. Installable sur l'iPhone.
- Outil d'ajout lancé sur mon PC (double-clic), avec l'aperçu et le bouton « Publier ».
- Données dans des fichiers du projet. Favoris enregistrés sur chaque appareil.
- Carte et relief : MapLibre GL, avec des fonds gratuits dont les conditions sont à vérifier (France et Espagne).
- Budget : 0 €, usage personnel et famille. Pas de nom de domaine.
- Je n'ai qu'à créer un compte GitHub : me guider pas à pas. Annoncer les limites de taille actuelles.

## 9. Étapes, à enchaîner
A. Base des 221 sommets  B. Carte et étoiles  C. Fiche, profil, GPX  D. Outil d'ajout sur PC et publication
E. Dépôt Garmin et validation  F. Photos localisées et page de sortie  G. Récap, favoris, profil
H. Vue 3D  I. Version PC, tests, relecture sécurité, mise en ligne.

## 10. C'est fini quand
- Les 221 sommets sont sur la carte, à la bonne place.
- Un sommet coché à la main compte ; une sortie Garmin déposée s'affiche avec trace et photos.
- Le lien s'ouvre sur un autre téléphone et ne permet rien de modifier.
- Aucune donnée inventée ; A-VERIFIER.md liste ce qui manque.
