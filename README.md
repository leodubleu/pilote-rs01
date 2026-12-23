# Pilote RS.01

Conduire une voiture CaDA RS.01 (C51094W) en Bluetooth depuis un ordinateur, avec une vue 3D.

- `rs01-pilote/` : version Python, avec une page web (Mac, et Windows non testé)
- `rs01-rust/` : version Rust, une vraie appli Mac

Les deux ont leur propre README.

## Versions

| Version | Ajouts |
|---|---|
| v1.0 | Version Python : page 3D, clavier, modes de vitesse (simulation) |
| v1.1 | La vraie voiture obéit, vitesses mesurées |
| v2.0 | Appli Mac en Rust, garage, mesure du braquage |
| v2.1 | Mode programmation par blocs |
| v2.2 | Menu, cartes circuit, maison et vierge, chocs, débogage |
| v2.3 | Éditeur de circuits, chrono et fantôme, manette, sons |

Revenir à une version : `git checkout v2.2`. Retour à la dernière : `git checkout main`.
