# Matériel : remplacer la carte d'origine (projet en pause)

But : une carte programmable dans la voiture, une liaison sécurisée et une caméra.

## La carte d'origine

- Référence `SY-JV9092RX-2.4G-DL`, environ 5 × 2 cm, vissée dans le châssis sous un capot.
- Puce Panchip `PAN2211PWCA` : radio 2,4 GHz et petit processeur, mémoire OTP (programmée une
  seule fois en usine). On ne peut donc ni changer son programme, ni sécuriser la liaison.
- `L` / `R` : moteur de direction, à l'avant, sans capteur visible. `B` / `F` : moteur de propulsion, à l'arrière.
- `B+` / `B-` : 3 piles AA (4,5 V).

La garder intacte : on dessoude seulement les fils, pour pouvoir revenir en arrière.

## Pièces retenues

| Pièce | Rôle |
|---|---|
| Seeed XIAO ESP32-S3 Sense (21 × 17,8 × 15 mm) | processeur, Bluetooth, Wi-Fi, caméra |
| Module DRV8833 | pilote des deux moteurs |
| Convertisseur élévateur 5 V (type Pololu U3V16F5) | alimente la XIAO quand les piles faiblissent |
| 470 µF, et 2 × 100 nF | chutes de tension, parasites des moteurs |

Câblage : piles -> interrupteur -> DRV8833 et convertisseur ; convertisseur -> 5V de la XIAO ;
4 fils d'ordres et 1 fil de réveil vers le DRV8833 ; toutes les masses ensemble.
Ne pas brancher l'USB et les piles en même temps.

## Emplacement

- XIAO, caméra et convertisseur sous le pare-brise ; habitacle d'environ 4,8 × 5 cm (estimé sur photo).
- DRV8833 et gros condensateur à la place de la carte d'origine.
- Un trou de 6 à 8 mm dans le capot du châssis, percé capot démonté, une fois les pièces reçues.

## Encore à faire

- [ ] Mesurer la hauteur sous le pare-brise (2,5 cm au moins)
- [ ] Mesurer le courant du moteur arrière bloqué (2 A au plus pour le DRV8833)
- [ ] Vérifier les brins de fil qui dépassent sur le moteur arrière
- [ ] Prendre en photo le capot, dessus et dessous
- [ ] Programme de la carte : appairage, liaison chiffrée, arrêt automatique, vidéo protégée
