# Pilote RS.01

Conduis la CaDA Renault Sport RS.01 (C51094W) au clavier depuis une page web.

## Lancer

Il faut Python 3.9 ou plus récent. Dans un terminal, depuis ce dossier :

    python3 lancer.py        (Mac)
    py lancer.py             (Windows)

La page s'ouvre sur http://localhost:8101. Sur Mac, accepte la demande
d'autorisation Bluetooth du Terminal. Ensuite :

1. Ferme l'appli CaDA du téléphone et éteins la télécommande.
2. Allume la voiture et pose-la près du PC, roues en l'air pour le premier essai.
3. Clique sur « Connecter la voiture ». N'appaire rien dans les réglages Bluetooth.

Pour essayer sans voiture : `python3 lancer.py --demo`

## Commandes

| Touche | Action |
|---|---|
| ZQSD ou flèches | conduire |
| Espace | arrêt |
| 1 à 4 | Débutant 35 %, Ville 55 %, Sport 75 %, Course 100 % (modifiables dans Réglages) |
| L | phares, si ta voiture en a |
| C / R | changer de caméra / revenir au départ |

## Si ça ne marche pas

- **Voiture introuvable** : éteins et rallume la voiture, rapproche-la, réessaie.
- **Bluetooth bloqué (Mac)** : Réglages Système > Confidentialité et sécurité >
  Bluetooth, autorise le Terminal. Le terminal intégré de VS Code ou PyCharm peut
  échouer ; utilise l'application Terminal.
- **La voiture n'avance pas en Débutant** : le moteur manque de force à bas
  régime, monte la limite de ce mode dans Réglages.
- **Sens inversé, ou elle tire d'un côté** : Réglages.

## Sécurité

La voiture passe au point mort si la page se ferme, perd le focus ou se tait
plus d'une demi-seconde, et quand tu arrêtes le programme avec Ctrl + C.
Le serveur n'est joignable que depuis ce PC.

## Limites

- La voiture n'envoie ni sa vitesse ni sa position : l'écran montre une
  estimation calculée à partir de tes touches (3,8 km/h à 100 %).
- La voiture 3D est une GT en briques dessinée pour ce projet, pas une copie
  exacte du modèle.

## Fichiers

- `cada/protocole.py` : messages Bluetooth, portés de BrickController2 (MIT)
- `cada/radio_mac.py`, `cada/radio_windows.py` : émission et écoute
- `cada/pilote.py` : recherche, conduite, arrêt de sécurité
- `serveur.py` : page web et liaison avec elle
- `web/` : la page (three.js, police Saira)
- `python3 -m unittest` : tests
