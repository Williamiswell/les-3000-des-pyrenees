# Modifications à faire

Voici un lot de modifications. Fais-les dans l'ordre, teste chacune, ajoute les règles au cahier des charges et ne mets rien en ligne sans mon accord. Autorise dans la politique de sécurité (CSP) seulement les nouveaux domaines nécessaires. Affiche les sources et mentions demandées par chaque service. Si une chose n'est pas possible ou a changé dans les conditions d'un service, dis-le-moi au lieu de la contourner.

## Balisage
1. Retire les drapeaux blanc et rouge décoratifs à côté des titres.
2. Pour chaque parcours, affiche le balisage réel d'après les itinéraires balisés d'OpenStreetMap : GR (blanc et rouge), GR de Pays (jaune et rouge), PR (jaune), et les balisages espagnols avec leurs couleurs. S'il y en a plusieurs, liste-les dans l'ordre avec les kilomètres concernés. Marque les portions sans balisage connu « hors sentier balisé ou non renseigné ».

## Météo
3. Sur chaque fiche sommet, ajoute le widget gratuit de prévisions meteoblue réglé sur les coordonnées et l'altitude du sommet (jamais une recherche par nom), avec le lien vers meteoblue exigé par ses conditions.
4. Ajoute aussi le widget de cartes météo animées meteoblue (nuages et pluie, vent), centré sur le sommet. Ne le charge que quand je l'ouvre.
5. Pour chaque sortie, enregistre avec Open-Meteo la météo du jour aux heures de la sortie, au départ et au point le plus haut : température, ressenti, vent, rafales, pluie, neige, nébulosité. Affiche-la dans le récap avec la mention « estimation par modèle » et la source. Fais-le aussi pour la sortie Canigou existante.

## Cartes et satellite
6. Ajoute un fond de carte « Satellite d'hier » (NASA GIBS, couleurs naturelles) avec la date de l'image.
7. Ajoute un fond de carte « Sentinel-2 récent » avec le service WMTS de Copernicus Data Space. Guide-moi pas à pas pour créer l'instance ; je saisis moi-même mes identifiants. Affiche la date de l'image, laisse voir les nuages. Si le quota est épuisé ou le service indisponible, affiche un message et reviens au fond normal. Aucun mot de passe ni secret dans le dépôt ; avant publication, dis-moi ce qui sera visible dans le code.
8. Sur chaque fiche sommet, ajoute un bouton « Neige vue du ciel » qui ouvre Copernicus Browser sur le sommet avec la couche de couverture neigeuse.
9. Ajoute un bouton « Voir la heatmap Strava » qui ouvre le site de Strava sur la zone du sommet, sans intégrer ses tuiles.

## Sorties réalisées
10. Le point sur la carte reste à l'endroit choisi quand je lève le doigt du profil.
11. Ajoute un bouton « Lecture » qui fait avancer le point sur la trace et sur le profil, avec pause et vitesse réglable, en affichant l'heure, le kilomètre et l'altitude. Sur iPhone, la carte et le profil doivent être visibles en même temps.

## Fin
Teste sur ordinateur et en format iPhone, vérifie qu'aucune donnée personnelle nouvelle ne devient publique, puis donne-moi la liste de ce qui est fait, de ce qui ne l'est pas et de ce que je dois faire moi-même.
