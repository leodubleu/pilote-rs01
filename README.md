# Pilobrik

Conduire une voiture en briques CaDA RS.01 (C51094W) en Bluetooth depuis un Mac ou un PC Windows, au
clavier ou à la manette, avec une vue 3D. Sans la voiture, tout marche aussi en simulation.
En français ou en anglais.

![Le menu de l'appli](captures/menu.jpg)

## Ce que fait l'appli

- **Conduire la vraie voiture** : quatre modes de vitesse, clavier ou manette, connexion en 3 secondes environ.
- **Programmer** des trajets avec des blocs à empiler, à simuler puis à lancer sur la voiture.
- **Créer ses circuits** : tracé à la souris, cônes, murets et pneus.
- **Chrono, records et fantôme** du meilleur tour, en simulation.
- **Garage** : cinq carrosseries en briques, des couleurs et un numéro.
- **Trois décors** : circuit, maison, sol gradué. Et des sons.

| Programmer | Créer un circuit | Garage |
|---|---|---|
| ![Des blocs et le trajet prévu](captures/programmer.jpg) | ![L'éditeur de circuits](captures/circuits.jpg) | ![Le choix de la carrosserie](captures/garage.jpg) |

## Installer

GitHub fabrique les deux applis à chaque envoi sur `main` : ouvre la dernière ligne verte de
[cette page](https://github.com/leodubleu/pilote-rs01/actions/workflows/tests.yml?query=branch%3Amain),
connecté à GitHub, puis descends jusqu'à « Artifacts ».

| Système | Fichier | Au premier lancement |
|---|---|---|
| Windows 10 ou 11 | `Pilobrik-windows` | « Informations complémentaires », puis « Exécuter quand même » |
| Mac à puce Apple, macOS 13.3 ou plus | `Pilobrik-mac` | essaie de l'ouvrir, puis Réglages Système > Confidentialité et sécurité > « Ouvrir quand même » |

L'avertissement vient de ce que les applis ne sont pas signées par un éditeur reconnu.

### Construire soi-même sur Mac

Il faut les outils d'Apple (`xcode-select --install`) et [Rust](https://rustup.rs) 1.88 ou plus récent.

```bash
git clone https://github.com/leodubleu/pilote-rs01.git
cd pilote-rs01/rs01-rust
bash construire.sh
```

La première construction prend quelques minutes. Le script crée `Pilobrik.app` et l'ouvre.

### Construire soi-même sur Windows

Il faut Rust et les « Outils de build C++ » de Visual Studio.

```bash
git clone https://github.com/leodubleu/pilote-rs01.git
cd pilote-rs01/rs01-rust
cargo run --release --locked
```

## Premier essai avec la voiture

1. Ferme l'appli CaDA du téléphone et éteins la télécommande : la voiture n'écoute qu'un pilote.
2. Allume la voiture près de l'ordinateur, roues en l'air.
3. Clique sur « Connecter la voiture » et accepte la demande Bluetooth du Mac. N'appaire rien dans
   les réglages de l'ordinateur.

| Touche | Action |
|---|---|
| ZQSD ou flèches | conduire |
| Espace | arrêt |
| 1 à 4 | mode Débutant, Ville, Sport, Course |
| M, P, E, G | menu, programmer, circuits, garage |
| C, R, L | caméra, retour au départ, phares à l'écran |
| F, N | fantôme, sons |
| Échap | retour |

La manette, les mesures et le reste sont expliqués dans [le guide de l'appli](rs01-rust/README.md).

## Si ça ne marche pas

- **Voiture non reconnue** : seules celles qui parlent comme la RS.01 marchent. Le journal s'exporte dans Réglages > Débogage.
- **Voiture introuvable** : éteins-la, rallume-la, rapproche-la, et vérifie que l'appli du téléphone est fermée.
- **Bluetooth éteint** : allume-le dans les réglages de l'ordinateur, puis réessaie.
- **Bluetooth bloqué sur Mac** : Réglages Système > Confidentialité et sécurité > Bluetooth, autorise Pilobrik.
- **« Windows n'arrive pas à émettre »** : Bluetooth éteint, ou adaptateur qui ne sait pas diffuser en Bluetooth LE.
- **Elle n'avance pas** : les crans 1 à 3 ne la font pas bouger. Si le cran 4 ne suffit plus, change les piles.
- **Sens inversé, ou elle tire d'un côté** : Réglages.

## Ce qui a été essayé

| | État |
|---|---|
| Appli Rust sur Mac, avec la vraie voiture (v2.3) | essayée |
| Version Python sur Mac, avec la vraie voiture | essayée |
| Appli Rust sur Windows 11, avec la vraie voiture | essayée |
| Version Python sur Windows | pas essayée |
| Vraie manette | pas encore essayée, seulement une manette simulée |
| Autres voitures CaDA | pas essayées ; seules celles qui parlent comme la RS.01 peuvent répondre |

## Limites et sécurité

- La voiture ne renvoie ni sa vitesse ni sa position : l'écran montre une estimation, calée sur des
  mesures faites à la règle.
- Elle s'arrête si la fenêtre n'est plus devant, si l'appli se tait plus d'une demi-seconde, si la
  manette se débranche, et quand on quitte.
- La liaison d'origine n'est pas protégée : une autre appli proche peut appeler la voiture.
- L'appli n'ouvre aucun port réseau et son code n'envoie aucune donnée. Les réglages restent sur l'ordinateur.

## Le dépôt

| Dossier | Contenu |
|---|---|
| [`rs01-rust/`](rs01-rust/README.md) | l'appli Mac et Windows, celle qui évolue |
| [`rs01-pilote/`](rs01-pilote/README.md) | la première version, en Python avec une page web ; gardée, mais figée |
| [`MATERIEL.md`](MATERIEL.md) | notes pour remplacer la carte de la voiture (en pause) |

Les tests, depuis `rs01-rust/` : `cargo test` pour le protocole, `npm test` pour l'interface.
GitHub les lance à chaque envoi.

## Versions

| Version | Ajouts |
|---|---|
| v1.0 | Version Python : page 3D, clavier, modes de vitesse (simulation) |
| v1.1 | La vraie voiture obéit, vitesses mesurées |
| v2.0 | Appli Mac en Rust, garage, mesure du braquage |
| v2.1 | Mode programmation par blocs |
| v2.2 | Menu, cartes circuit, maison et vierge, chocs, débogage |
| v2.3 | Éditeur de circuits, chrono et fantôme, manette, sons |
| v2.4 (en préparation) | L'appli s'appelle Pilobrik, Windows, anglais, export du journal, applis fabriquées par GitHub |

Revenir à une version : `git checkout v2.2`. Retour à la dernière : `git checkout main`.

La suite : la v3.0, première version publique.

## Auteurs

[leodubleu](https://github.com/leodubleu) et Claude (Anthropic).

Le format des messages Bluetooth vient de [BrickController2](https://github.com/vicocz/brickcontroller2)
(licence MIT, [copie](rs01-rust/LICENCE-brickcontroller2.txt)). La 3D utilise three.js (MIT) et la police
Saira (OFL).

Pilobrik est sous [licence MIT](LICENSE). Le fichier `CREDITS.txt`, joint aux applis, donne les licences de tout
ce qu'elles contiennent.

Projet personnel, sans lien avec CaDA ni Renault.
