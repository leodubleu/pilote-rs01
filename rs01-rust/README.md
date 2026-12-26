# Pilobrik

La même conduite que la version Python, dans une vraie appli Mac ou Windows : pas de Python,
pas de Terminal une fois construite, aucun port réseau ouvert.

## Construire l'appli (une seule fois)

Pour la télécharger toute faite : voir [le README principal](../README.md#installer).

### Sur Mac

Il faut Rust 1.88 ou plus récent (`rustup update stable`) et les outils d'Apple
(`xcode-select --install`). Dans un terminal, depuis ce dossier :

    bash construire.sh

La première fois prend quelques minutes. Le script crée `Pilobrik.app` et l'ouvre.

### Sur Windows

Il faut Windows 10 ou 11, Rust et les « Outils de build C++ » de Visual Studio. Dans ce dossier :

    cargo run --release --locked

## Conduire

1. Ferme l'appli CaDA du téléphone et éteins la télécommande.
2. Allume la voiture, tout près de l'ordinateur.
3. Clique sur « Connecter la voiture » et accepte la demande Bluetooth du Mac.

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

Le programme reste dans l'ordinateur, qui envoie les ordres un par un. La voiture ne renvoie pas
sa position : les distances viennent de tes mesures et l'erreur grandit à chaque bloc.
Chronomètre un demi-tour de chaque côté (« Mesurer le braquage ») pour des virages justes.

## Mesurer

Réglages > « Mesurer les vitesses » et « Mesurer le braquage ». Tout est gardé dans
`~/Library/Application Support/Pilobrik/donnees.json` (`%APPDATA%\Pilobrik` sur Windows). Les réglages de
l'ancien nom, Pilote RS01, sont repris au premier lancement ; leur fichier reste en place.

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
- `ui/textes.js` : les textes anglais ; un test signale ceux qui manquent
- `ui/app.js` : le démarrage et la boucle d'images ; `ui/base.js` : l'état partagé
- `ui/donnees.js` : ce qui est enregistré ; `ui/mesures.js` : vitesses et braquage réels
- `ui/commandes.js`, `ui/manette.js`, `ui/conduite.js`, `ui/connexion.js`, `ui/liaison.js` : du clavier à la voiture
- `ui/scene.js`, `ui/cartes.js`, `ui/lieux.js` : la 3D, les décors, les obstacles et les chocs
- `ui/ecrans.js`, `ui/garage.js`, `ui/reglages.js`, `ui/debogage.js` : les écrans et les panneaux
- `ui/circuits.js`, `ui/editeur.js`, `ui/dessin.js` : tracés, plan, panneau de l'éditeur
- `ui/chrono.js`, `ui/jeu.js`, `ui/sons.js` : tours, record, fantôme, sons
- `ui/programme.js`, `ui/atelier.js` : les blocs, leur traduction en ordres, leur exécution
- `ui/voiture.js`, `ui/carrosseries.js`, `ui/briques.js` : la voiture en briques, les modèles et les palettes
- `cargo test` : les tests du protocole et des arrêts de sécurité
- `npm test` : les tests de l'interface (Node 22.15 ou plus, rien à installer)

GitHub lance les deux à chaque envoi, et fabrique en plus les applis Mac et Windows sur `main`.

Les modèles du garage sont des dessins originaux inspirés de grandes familles de
voitures de course, pas des copies de voitures existantes. Seule l'image change :
la vraie voiture garde ses pièces.
