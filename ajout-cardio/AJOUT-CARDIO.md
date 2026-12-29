# Ajout : fréquence cardiaque dans le récap d'une sortie
Visuel : maquette/sortie-cardio.png (code de référence : sortie-cardio-reference.html, à ne pas copier tel quel :
il dépend d'un outil de maquette). Les chiffres affichés sont inventés.

## Où
Récap > toucher une sortie > page de la sortie.

## Contenu, de haut en bas
1. FC moyenne, FC max, D+, distance.
2. Trace colorée par zone cardiaque, avec légende. Zones de la montre si le fichier les donne, sinon
   % de la FC max : <60, 60-70, 70-80, 80-90, >90. FC max réglable par moi, jamais devinée.
   Couleurs : #E99C65, #DD7534, #C25612, #8F3A0C, #5A2205.
3. Bascule « Selon la distance » / « Selon le D+ » : altitude au-dessus, FC en dessous, même axe horizontal,
   jamais deux échelles sur un seul graphique. D+ = dénivelé positif cumulé, lissé ; la descente n'en ajoute pas
   et reste visible dans la vue distance.
4. Curseur commun : au survol ou au doigt, afficher km, D+, altitude et FC, et placer le point sur la trace.
5. Tableau par tranche de 250 m de D+ : FC moyenne et FC max.

## Données
FIT d'origine de préférence, ou GPX contenant la FC. Sans FC : « Fréquence cardiaque non enregistrée »,
trace d'une seule couleur, rien d'estimé. Trous du capteur : interrompre la courbe.

## Confidentialité (remplace la règle « FC non affichée » du cahier des charges)
- Par défaut : visible uniquement dans l'outil sur mon PC. Rien sur la FC n'est publié.
- Option « Publier le cardio » par sortie, désactivée par défaut, avec l'avertissement que le site est public.
  Une fois activée, il apparaît aussi sur iPhone et pour toute personne qui consulte le site.
