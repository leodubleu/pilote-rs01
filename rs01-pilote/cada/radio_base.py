"""Interface commune des radios, et radio factice pour essayer sans voiture."""
from __future__ import annotations

import asyncio

from .protocole import VoitureV1


class ErreurRadio(Exception):
    """Message affichable tel quel à l'utilisateur."""


class RadioFactice:
    nom = "démo"

    def __init__(self):
        self.emissions = []
        self._tache = None

    async def ouvrir(self):
        pass

    def habiller(self, message: bytes, generation: int) -> bytes:
        return message

    async def emettre(self, trame: bytes):
        self.emissions.append(trame)

    async def silence(self):
        pass

    async def ecouter(self, rappel):
        async def reponse():
            await asyncio.sleep(1)
            recherche = self.emissions[-1]
            rappel(b"\xf0\xff\x75\x49\x01\x02\x03" + recherche[5:8] + bytes(8))
        self._tache = asyncio.ensure_future(reponse())

    async def arreter_ecoute(self):
        if self._tache:
            self._tache.cancel()


def choisir_radio(demo=False):
    import sys
    if demo:
        return RadioFactice()
    if sys.platform == "darwin":
        from .radio_mac import RadioMac
        return RadioMac()
    if sys.platform == "win32":
        from .radio_windows import RadioWindows
        return RadioWindows()
    raise ErreurRadio("Seuls macOS et Windows sont pris en charge pour piloter la voiture.")
