# Pilote RS.01

Conduis la CaDA Renault Sport RS.01 (C51094W) au clavier depuis une page web.

## Lancer

Il faut Python 3.9 ou plus récent. Dans un terminal, depuis ce dossier :

    python3 lancer.py        (Mac)
    py lancer.py             (Windows)

Sur Windows, la page s'ouvre dans le navigateur (http://localhost:8101). Sur Mac,
une fenêtre « Pilote RS.01 » s'ouvre : ferme-la pour arrêter. La première
fois, accepte la demande
d'autorisation Bluetooth du Terminal. Ensuite :

1. Ferme l'appli CaDA du téléphone et éteins la télécommande.
2. Allume la voiture et pose-la près du PC, roues en l'air pour le premier essai.
3. Clique sur « Connecter la voiture ». N'appaire rien dans les réglages Bluetooth.

Pour voir la page sans Bluetooth : `python3 lancer.py --demo` (la vraie voiture ne
bouge pas dans ce mode).

L'appli CaDA du téléphone doit être complètement fermée : la voiture répond à
celui qui l'appelle. `journal.txt` garde la trace des appels et des réponses.

## Commandes

| Touche | Action |
|---|---|
| ZQSD ou flèches | conduire |
| Espace | arrêt |
| 1 à 4 | Débutant cran 4, Ville 5, Sport 6, Course 7 (modifiables dans Réglages) |
| L | phares, si ta voiture en a |
| C / R | changer de caméra / revenir au départ |

## Si ça ne marche pas

- **Voiture introuvable** : éteins et rallume la voiture, rapproche-la, réessaie.
- **Bluetooth bloqué (Mac)** : Réglages Système > Confidentialité et sécurité >
  Bluetooth, autorise le Terminal. Le terminal intégré de VS Code ou PyCharm peut
  échouer ; utilise l'application Terminal.
- **La voiture n'avance pas en Débutant** : les crans 1 à 3 ne la font pas bouger,
  et piles faibles, le cran 4 peut ne plus suffire. Change les piles ou monte ce mode.
- **Sens inversé, ou elle tire d'un côté** : Réglages.

## Sécurité

La voiture passe au point mort si la page se ferme, perd le focus ou se tait
plus d'une demi-seconde, et quand tu arrêtes le programme avec Ctrl + C.
Le serveur n'est joignable que depuis ce PC.

## Limites

- La voiture n'envoie ni sa vitesse ni sa position : l'écran montre une
  estimation. Réglages > Mesurer les vitesses la cale sur tes propres mesures,
  gardées dans `mesures.json`.
- La voiture 3D est une GT en briques dessinée pour ce projet, pas une copie
  exacte du modèle.

## Fichiers

- `cada/protocole.py` : messages Bluetooth, portés de BrickController2 (MIT)
- `cada/radio_mac.py`, `cada/radio_windows.py` : émission et écoute
- `cada/pilote.py` : recherche, conduite, arrêt de sécurité
- `serveur.py` : page web et liaison avec elle
- `web/` : la page (three.js, police Saira)
- `python3 -m unittest` : tests
