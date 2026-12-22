"""Protocole Bluetooth des voitures CaDA (diffusion BLE, sans appairage).

Porté en Python depuis BrickController2 (licence MIT, voir
LICENCE-brickcontroller2.txt) : https://github.com/vicocz/brickcontroller2

BrickController2 connaît deux générations d'électronique. La troisième, relevée
sur une RS.01 (C51094W) en écoutant l'appli iPhone, n'y figure pas :

    appel      A5 0E 07 83 | 00 00 00                  | 00       | 5C
    commande   7D 0E 07 83 | adresse de la voiture (3) | commande | 72

- La voiture ignore les commandes tant qu'elle n'a pas reçu l'appel. Elle répond
  5C 0E 07 83 <adresse> 0E A5 à l'appel, et 72 0E 07 83 <adresse> 0E 7D ensuite
  (données fabricant FFF0). Son silence signale donc une liaison perdue.
- commande : 4 bits de vitesse puis 4 bits de direction. Bit fort à 1 : avant ou
  gauche ; à 0 : arrière ou droite. Les 3 autres bits donnent la force, de 0 à 7.
"""
from __future__ import annotations

import os

ID_FABRICANT = 0xC200
_GRAINE = bytes((0x43, 0x41, 0x52))
_GRAINE_V3 = bytes((0xC2, 0xC3, 0xC4, 0xC5, 0xC6))
_ENTETE = bytes((0x71, 0x0F, 0x55))
_TABLE = bytes.fromhex(
    "f4a8a08c28ec44006c482498d49c0cac" "a4bccc8038e85c1c94b0c854340874f0"
    "dc14c4c05018647c70788890582cf884" "30686004404ce0b8d8fc2010e43cd0b4"
)


# --- Couche radio -----------------------------------------------------------

def _miroir(v: int, bits: int) -> int:
    return int(format(v, f"0{bits}b")[::-1], 2)


def _crc16(graine: bytes, donnees: bytes) -> int:
    r = 0xFFFF
    for o in bytes(reversed(graine)) + bytes(_miroir(b, 8) for b in donnees):
        r ^= o << 8
        for _ in range(8):
            r = ((r << 1) ^ 0x1021 if r & 0x8000 else r << 1) & 0xFFFF
    return _miroir(r, 16) ^ 0xFFFF


def _blanchir(tampon: bytearray, debut: int, valeur: int) -> None:
    c = [1] + [(valeur >> i) & 1 for i in range(5, -1, -1)]
    for i in range(debut, len(tampon)):
        for bit in range(8):
            c3, c6 = c[3], c[6]
            c = [c6, c[0], c[1], c[2], c3 ^ c6, c[4], c[5]]
            tampon[i] ^= c[0] << bit


def trame_radio(donnees: bytes, decalage: int, graine=_GRAINE, cle=0x26) -> bytes:
    """24 octets (générations 1) ou 19 (génération 3) à diffuser. `decalage` dépend du système (13 Apple, 15 sinon)."""
    t = bytearray(decalage)
    t += bytes(_miroir(b, 8) for b in _ENTETE + bytes(reversed(graine)))
    t += donnees
    t += _crc16(graine, donnees).to_bytes(2, "little")
    _blanchir(t, decalage + len(_ENTETE), 0x3F)
    _blanchir(t, 0, cle)
    return bytes(t[decalage:])


def lire_trame(trame: bytes, decalage: int):
    """Inverse de trame_radio : les 16 octets utiles, ou None si ce n'en est pas une."""
    if len(trame) < 24:
        return None
    t = bytearray(decalage) + bytearray(trame[:24])
    _blanchir(t, 0, 0x26)          # un XOR : l'appliquer deux fois l'annule
    _blanchir(t, decalage + 3, 0x3F)
    donnees = bytes(t[decalage + 6:decalage + 22])
    return donnees if trame_radio(donnees, decalage) == bytes(trame[:24]) else None


def trame_v3(donnees: bytes, decalage: int) -> bytes:
    return trame_radio(donnees, decalage, _GRAINE_V3, 0x25)


def lire_v3(trame: bytes):
    """Les 9 octets d'un message d'iPhone de génération 3, ou None."""
    if len(trame) < 19:
        return None
    t = bytearray(13) + bytearray(trame[:19])
    _blanchir(t, 0, 0x25)
    _blanchir(t, 16, 0x3F)
    d = bytes(t[21:30])
    return d if trame_v3(d, 13) == bytes(trame[:19]) else None


def chiffrer(d: bytearray) -> None:
    """Brouille sur place les 8 octets de commande (première génération)."""
    def echange(a, haut_a, b, haut_b):
        sa, sb = (4 if haut_a else 0), (4 if haut_b else 0)
        qa, qb = (d[a] >> sa) & 15, (d[b] >> sb) & 15
        d[a] = (d[a] & ~(15 << sa) & 255) | (qb << sa)
        d[b] = (d[b] & ~(15 << sb) & 255) | (qa << sb)

    regles = ((2, 0, 6, 0), (2, 1, 5, 0), (3, 0, 4, 1), (3, 1, 4, 0),
              (5, 1, 7, 1), (6, 1, 7, 0), (2, 0, 3, 1), (2, 1, 3, 0))
    for bit, regle in enumerate(regles):
        if d[0] >> bit & 1:
            echange(*regle)
    for i in range(2, 8):
        d[i] ^= d[1] ^ 0x69
    for i in range(8):
        d[i] = _TABLE[d[i] // 4] + d[i] % 4


# --- Commandes --------------------------------------------------------------

def _octet(v: float) -> int:
    return max(0, min(255, int(128 + v * 128)))


def message_recherche(id_app: bytes) -> bytes:
    return bytes((0x75, 0x10, 0, 0, 0)) + id_app[:3] + bytes((0, 0, 0x80, 0x80, 0, 0, 0, 0))


class VoitureV1:
    generation = 1

    def __init__(self, adresse: bytes, id_app: bytes):
        self.adresse, self.id_app = bytes(adresse), bytes(id_app[:3])

    @property
    def nom(self):
        return "CaDA " + self.adresse.hex("-")

    def encoder(self, gaz, direction, av=False, ar=False, connexion=False) -> bytes:
        d = bytearray(os.urandom(2))
        d += bytes((_octet(-gaz), _octet(direction), av | ar << 1, 0, 0, 0))
        chiffrer(d)
        return bytes((0x75, 0x13)) + self.adresse + self.id_app + bytes(d)


class VoitureV2:
    generation = 2

    def __init__(self, adresse: bytes, id_app: bytes, sequence: int = 0xA1):
        self.adresse, self.id_app = bytes(adresse), bytes(id_app[:2])
        self._depart = self._seq = sequence

    @property
    def nom(self):
        return "CaDA " + self.adresse.hex("-")

    def encoder(self, gaz, direction, av=False, ar=False, connexion=False) -> bytes:
        entete = 0xAA if connexion else 0xBB
        g, v = _octet(-gaz), _octet(direction)
        if connexion or (g == 0x80 and v == 0x80):
            seq = self._depart
        else:
            seq = self._seq = (self._seq + 1) & 255
        t = bytearray((entete, 0x11, 0x11)) + self.adresse + self.id_app
        t += bytes((g, v, av | ar << 1, 0, seq, 0xCC, 0xB8, 0x92, entete & 0xF0))
        t[10] = sum(t) & 255
        t[7] ^= t[10]
        t[8] ^= t[10]
        return bytes(t)


APPEL_V3 = bytes.fromhex("a50e0783000000005c")
_COMMANDE_V3 = bytes.fromhex("7d0e0783")


class VoitureV3:
    generation = 3

    def __init__(self, adresse: bytes):
        self.adresse, self.id_app = bytes(adresse), b""

    @property
    def nom(self):
        return "CaDA " + self.adresse.hex("-")

    def encoder(self, gaz, direction, av=False, ar=False, connexion=False) -> bytes:
        v, d = (min(7, round(abs(x) * 7)) for x in (gaz, direction))
        commande = (v | (8 if gaz > 0 else 0)) << 4 | d | (8 if direction <= 0 else 0)
        return _COMMANDE_V3 + self.adresse + bytes((commande, 0x72))


def reponse_v3(annonce: bytes):
    """Voiture de génération 3 qui répond à un appel ou à une commande, ou None."""
    m = bytes(annonce)
    fins = {b"\xf0\xff\x5c": b"\x0e\xa5", b"\xf0\xff\x72": b"\x0e\x7d"}
    if len(m) == 11 and m[3:6] == b"\x0e\x07\x83" and fins.get(m[:3]) == m[9:] and any(m[6:9]):
        return VoitureV3(m[6:9])
    return None


def reconnaitre(annonce: bytes, id_app: bytes):
    """Voiture correspondant à une annonce reçue (ID fabricant compris), ou None."""
    m = bytes(annonce)
    if len(m) == 18 and m[:3] == b"\xf0\xff\x75" and m[3] & 0x40 and m[7:10] == id_app[:3]:
        return VoitureV1(m[4:7], id_app)
    if len(m) == 16 and m[:3] == b"\xaa\x11\x11":
        libre = m[3:5] == b"\0\0" and m[7] == 0x85
        if libre or m[3:5] == id_app[:2]:
            return VoitureV2(m[5:7], id_app, m[11])
    return None
