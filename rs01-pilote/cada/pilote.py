"""Cherche la voiture puis lui diffuse en continu la dernière commande."""
from __future__ import annotations

import asyncio

from .protocole import message_recherche, reconnaitre
from .radio_base import ErreurRadio

NEUTRE = (0.0, 0.0)
DELAI_SECURITE = 0.5     # sans nouvelle de la page : on coupe les gaz
INTERVALLE_MIN = 0.06    # entre deux changements de trame
DUREE_RECHERCHE = 20


def _borner(v):
    v = float(v)
    return max(-1.0, min(1.0, v)) if v == v else 0.0


class Pilote:
    def __init__(self, radio, id_app: bytes, prevenir):
        self.radio, self.id_app, self.prevenir = radio, id_app, prevenir
        self.statut, self.message, self.voiture = "deconnecte", "", None
        self._cmd, self._phares, self._vu = NEUTRE, (False, False), 0.0
        self._reveil = asyncio.Event()
        self._tache = None

    def etat(self):
        return {"type": "etat", "statut": self.statut, "message": self.message,
                "radio": self.radio.nom, "voiture": self.voiture.nom if self.voiture else None,
                "generation": self.voiture.generation if self.voiture else None}

    async def _changer(self, statut, message=""):
        self.statut, self.message = statut, message
        await self.prevenir(self.etat())

    def commander(self, gaz, direction, av, ar):
        self._cmd = (_borner(gaz), _borner(direction))
        self._phares = (bool(av), bool(ar))
        self._vu = asyncio.get_running_loop().time()
        self._reveil.set()

    def relacher(self):
        self._cmd = NEUTRE
        self._reveil.set()

    def connecter(self):
        if self._tache is None or self._tache.done():
            self._tache = asyncio.ensure_future(self._vie())

    async def deconnecter(self):
        if self._tache and not self._tache.done():
            self._tache.cancel()
            await asyncio.gather(self._tache, return_exceptions=True)

    async def _emettre(self, message, generation):
        await self.radio.emettre(self.radio.habiller(message, generation))

    async def _vie(self):
        erreur = None
        try:
            await self._changer("recherche")
            await self.radio.ouvrir()
            self.voiture = await self._chercher()
            await self._emettre(self.voiture.encoder(0, 0, connexion=True), self.voiture.generation)
            await asyncio.sleep(1)
            self._cmd = NEUTRE
            await self._changer("connecte")
            await self._conduire()
        except ErreurRadio as e:
            erreur = str(e)
        except Exception as e:  # une panne ne doit jamais laisser la voiture rouler
            erreur = f"Erreur inattendue : {type(e).__name__} : {e}"
        finally:
            await asyncio.shield(self._fermer(erreur))

    async def _fermer(self, erreur):
        try:
            if self.voiture:
                await self._emettre(self.voiture.encoder(0, 0), self.voiture.generation)
                await asyncio.sleep(0.4)
            await self.radio.silence()
        except Exception:
            pass
        self.voiture = None
        await self._changer("erreur" if erreur else "deconnecte", erreur or "")

    async def _chercher(self):
        trouvee = asyncio.get_running_loop().create_future()

        def annonce(brut):
            v = reconnaitre(brut, self.id_app)
            if v and not trouvee.done():
                trouvee.set_result(v)

        await self._emettre(message_recherche(self.id_app), 1)
        await self.radio.ecouter(annonce)
        try:
            return await asyncio.wait_for(trouvee, DUREE_RECHERCHE)
        except asyncio.TimeoutError:
            raise ErreurRadio(
                "Voiture introuvable. Éteins-la puis rallume-la, rapproche-la du PC, "
                "ferme l'appli CaDA du téléphone et éteins la télécommande, puis réessaie.") from None
        finally:
            await self.radio.arreter_ecoute()

    async def _conduire(self):
        boucle = asyncio.get_running_loop()
        envoye = None
        while True:
            silence = boucle.time() - self._vu > DELAI_SECURITE
            voulu = (NEUTRE if silence else self._cmd) + self._phares
            if voulu != envoye:
                await self._emettre(self.voiture.encoder(*voulu), self.voiture.generation)
                envoye = voulu
                await asyncio.sleep(INTERVALLE_MIN)
            self._reveil.clear()
            if self._cmd + self._phares != voulu and not silence:
                continue
            try:
                await asyncio.wait_for(self._reveil.wait(), 0.1)
            except asyncio.TimeoutError:
                pass
