# Pilote RS.01, version Rust

La même conduite que la version Python, dans une vraie appli Mac : pas de Python,
pas de Terminal une fois construite, aucun port réseau ouvert.

## Construire l'appli (une seule fois)

Il faut Rust 1.88 ou plus récent (`rustup update stable`) et les outils d'Apple
(`xcode-select --install`). Dans un terminal, depuis ce dossier :

    bash construire.sh

La première fois prend quelques minutes. Le script crée `Pilote RS01.app` et l'ouvre.

## Conduire

1. Ferme l'appli CaDA du téléphone et éteins la télécommande.
2. Allume la voiture, tout près du Mac.
3. Clique sur « Connecter la voiture » et accepte la demande Bluetooth.

| Touche | Action |
|---|---|
| ZQSD ou flèches | conduire |
| Espace | arrêt |
| 1 à 4 | Débutant, Ville, Sport, Course |
| G | garage : modèle, couleurs, numéro |
| M | menu : choix de la carte |
| P | programmer des trajets |
| E | créer des circuits |
| F, N | fantôme, sons |
| Échap | retour |
| L, C, R | phares à l'écran, caméra, retour au départ |

N'ouvre pas la version Python et celle-ci en même temps : la voiture recevrait
deux pilotes.

## Créer un circuit

Touche E. « Dessiner » trace la boucle d'un seul geste ; « Modifier » déplace les points, et un
clic sur la route en ajoute un. Cônes, murets et pneus se posent d'un clic (R tourne un muret,
Suppr enlève, Cmd + Z annule). Le rose signale un virage trop serré pour la voiture.

## Chrono et fantôme

Le chrono part au passage de la ligne. Il faut suivre la route : couper ou rouler à l'envers ne
compte pas. Le meilleur tour devient un fantôme. Un record ne vaut que pour un tracé donné :
si la piste change, il ne compte plus. Tout ceci n'existe qu'en simulation, car la vraie
voiture ne renvoie pas sa position.

## Manette

Gâchettes : avancer et reculer, en dosant. Stick gauche ou croix : tourner. B : arrêt. A : phares.
Y : caméra. X : recommencer. LB, RB : mode. Start : menu. Après un arrêt ou si la manette se
débranche, la voiture s'arrête et il faut tout relâcher avant de repartir.

## Les cartes

Circuit, maison ou sol vierge gradué tous les 10 cm. Sans voiture reliée, murs et meubles
arrêtent la voiture à l'écran. Reliée, c'est la vraie voiture qui fait foi : l'écran ne la
bloque pas, et ne sait rien des obstacles de ta pièce.

Pour ajouter une carte : une fonction de plus dans `ui/cartes.js`, une ligne dans `CARTES`
et une image `ui/vignettes/<nom>.jpg`.

## Déboguer

Réglages > Débogage : infos en direct, zones de choc, ordre brut d'une seconde, journal Bluetooth.

## Programmer

Touche P, ou bouton « Programmer ». Clique sur un bloc ou glisse-le dans la pile ; un bloc
déposé dans « Répéter » est répété. Le trajet prévu s'affiche en pointillés. « Simuler »
ne fait bouger que l'écran, « Lancer sur la voiture » envoie vraiment les ordres.
Espace, Échap ou une touche de conduite arrête tout.

Le programme reste dans le Mac, qui envoie les ordres un par un. La voiture ne renvoie pas
sa position : les distances viennent de tes mesures et l'erreur grandit à chaque bloc.
Chronomètre un demi-tour de chaque côté (« Mesurer le braquage ») pour des virages justes.

## Mesurer

Réglages > « Mesurer les vitesses » et « Mesurer le braquage ». Tout est gardé dans
`~/Library/Application Support/Pilote RS01/donnees.json`.

L'angle affiché vaut atan(empattement / rayon). Sans mesure, l'appli suppose 23° et
un empattement de 12,3 cm.

## Sécurité

Point mort si la fenêtre n'est plus au premier plan, si elle se tait plus d'une
demi-seconde, et quand tu quittes. Sans réponse pendant 4 s, l'appli rappelle la voiture.

## Le code

- `src/protocole.rs` : messages Bluetooth, testés sur ceux captés entre l'iPhone et la voiture
- `src/pilote.rs` : appel, conduite, arrêts de sécurité
- `src/radio_mac.rs` : CoreBluetooth
- `src/fenetre.rs`, `src/donnees.rs` : fenêtre, menus, réglages
- `ui/cartes.js` : les lieux, les obstacles et les chocs
- `ui/circuits.js`, `ui/editeur.js` : tracés, dessin, éditeur
- `ui/chrono.js` : tours, record, fantôme ; `ui/manette.js`, `ui/sons.js`
- `ui/programme.js` : les blocs et leur traduction en ordres
- `ui/` : l'interface ; `ui/carrosseries.js` contient les modèles et les palettes
- `cargo test` : les tests

Les modèles du garage sont des dessins originaux inspirés de grandes familles de
voitures de course, pas des copies de voitures existantes. Seule l'image change :
la vraie voiture garde ses pièces.
