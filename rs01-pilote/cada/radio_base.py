"""Interface commune des radios, et radio factice pour essayer sans voiture."""
from __future__ import annotations


from .protocole import APPEL_V3


class ErreurRadio(Exception):
    """Message affichable tel quel à l'utilisateur."""


class RadioFactice:
    nom = "démo"

    def __init__(self):
        self.emissions = []
        self._rappel = None
        self.repond = True

    async def ouvrir(self):
        pass

    def habiller(self, message: bytes, generation: int) -> bytes:
        return message

    async def emettre(self, trame: bytes):
        self.emissions.append(trame)
        if self._rappel and self.repond:            # la fausse voiture répond
            r = "f0ff5c0e07830102030ea5" if trame == APPEL_V3 else "f0ff720e07830102030e7d"
            self._rappel("fabricant", bytes.fromhex(r))

    async def silence(self):
        pass

    async def ecouter(self, rappel):
        self._rappel = rappel

    async def arreter_ecoute(self):
        self._rappel = None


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
