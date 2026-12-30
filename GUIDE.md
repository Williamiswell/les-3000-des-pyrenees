# Guide : Les 3000 des Pyrénées

## Tous les jours
1. Double-clique sur **Ouvrir les 3000.cmd**. La page s'ouvre ; garde la fenêtre noire ouverte.
2. **Récap > Ajouter une sortie** : dépose le GPX ou le FIT exporté de Garmin Connect, puis les photos. Vérifie l'aperçu et enregistre.
3. Sommet sans trace : ouvre sa fiche, puis **J'ai gravi ce sommet**.
   Le cardio s'affiche sur la page de la sortie, sur ce PC seulement. **Régler ma FC max** fait apparaître les zones. **Publier le cardio** est désactivé par défaut.
4. De temps en temps : **Profil > Actualiser les parcours** relit les dernières sorties publiées sur Camptocamp.
5. **Profil > Publier** envoie la mise à jour en ligne. Le site change en quelques minutes.

## Première mise en ligne (une seule fois)
**Le site et le dépôt sont publics : traces complètes, photos, dates et récits seront visibles par n'importe qui.**
1. Sur github.com, connecte-toi, puis **+ > New repository**.
2. Donne un nom, par exemple `3000-pyrenees`. Choisis **Public**. Ne coche rien d'autre : le dépôt doit être vide. **Create repository**.
3. Copie son adresse (`https://github.com/ton-pseudo/3000-pyrenees`).
4. Dans l'outil, **Profil** : colle l'adresse, puis publie. Une fenêtre GitHub demande de te connecter : c'est normal. Aucun mot de passe n'est gardé dans le projet.
5. Sur GitHub, dans le dépôt : **Settings > Pages > Build and deployment**. Source : **Deploy from a branch**. Branche : **gh-pages** (le site ; `main` contient le projet), dossier **/ (root)**. **Save**.
6. Après quelques minutes, ouvre l'adresse affichée. Sur iPhone, dans Safari : **Partager > Sur l'écran d'accueil**.

## Fond « Sentinel-2 récent » (facultatif, gratuit)
1. Va sur https://dataspace.copernicus.eu et crée un compte gratuit (**Login**, puis **Register**). Confirme le courriel reçu.
2. Ouvre le tableau de bord Sentinel Hub : https://shapps.dataspace.copernicus.eu/dashboard/ et connecte-toi.
3. Menu **Configuration Utility**, puis **New configuration**. Nom : `les-3000`. Modèle : **Simple WMS template**. Crée.
4. Ouvre la configuration. Vérifie que la couche en couleurs naturelles utilise **Sentinel-2 L2A**, puis note son **identifiant de couche** (par exemple `NATURAL-COLOR`).
5. Copie l'**identifiant d'instance** (Instance ID) : 36 caractères, comme `1a2b3c4d-…`.
6. Dans l'outil : **Profil > Régler Sentinel-2**. Colle ces deux identifiants. Ne colle jamais ton mot de passe, ni un « Client secret ».
7. Sur la carte, choisis le fond **Sentinel-2 récent**.

L'identifiant d'instance sera visible par tous dans le site publié. Il ne donne pas accès à ton compte, mais d'autres pourraient consommer ton quota (10 000 requêtes par mois). Pour l'annuler : supprime la configuration dans le tableau de bord.
Les libellés du tableau de bord peuvent changer un peu.

## Sauvegarde
Les fichiers d'origine sont dans `originaux/` et les données dans `data/`. Ils n'existent que sur ce PC : copie tout le dossier du projet de temps en temps sur un disque externe.

## Pour vérifier
`node --test` lance les tests. Ce qui manque est dans `A-VERIFIER.md`.
